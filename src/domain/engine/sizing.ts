/**
 * Core sizing engine — pure function with no side effects.
 *
 * calculateBOM(input: SizingInput): NetworkBOM
 *
 * All port counts reference SWITCH_CATALOG constants — never hardcoded inline.
 * Formulas implement the Dell Leaf-Spine reference design:
 *   - Two redundant ToR leaf switches per rack
 *   - Full-mesh non-blocking spine (scales with leaf count)
 *   - OOB management switch per rack with saturation check
 *
 * RACK-03: Input uses racks array; engine derives rack count, totalServers,
 * and maxServersPerRack from the array rather than scalar fields.
 */

import { SWITCH_CATALOG } from '../catalog/hardware';
import { closNetworkUnits, packRacks, switchU } from './rack-packing';
import { aocLimitM, dacLimitM, worstLink, deriveRackHeightM, computeServerLeafLengthM, computeLeafSpineLengthM, computeVltLengthM, interRackCableLengthM } from './cable-length';
import type { SizingInput } from '../schemas/input';
import type { Advisory, ConstraintViolation, NetworkBOM } from '../schemas/bom';

/** Links from one border leaf to the tier above: one per upper switch, up to its uplink ports. */
export const borderLinksPerSwitch = (model: SizingInput['borderLeafModel'], upperSwitches: number): number =>
  model === 'none' ? 0 : Math.min(upperSwitches, SWITCH_CATALOG[model].uplinkPorts);

// OOB model is fixed (not selectable)
const OOB = SWITCH_CATALOG['S3248T-ON'];

/**
 * Calculate the full Bill of Materials for a Dell SONiC Leaf-Spine deployment.
 *
 * Pure function: same input always produces the same output. No side effects.
 *
 * @param input - Validated sizing parameters (racks array, connectivity, cable type, etc.)
 * @returns Complete NetworkBOM with switch counts, cable quantities, and violations
 */
export function calculateBOM(input: SizingInput): NetworkBOM {
  // ─── Dynamic model selection from input ──────────────────────────────────
  const LEAF = SWITCH_CATALOG[input.leafModel];
  const SPINE = SWITCH_CATALOG[input.spineModel];

  // ─── Rack Count (RACK-03) — derived from racks array length ───────────────
  const racks = input.racks.length;

  // --- Cable Length Geometry (Phase 26) ---
  const rackHeightM = deriveRackHeightM(input.rackSize);

  // ─── Server Totals (RACK-03) — derived from racks array ──────────────────
  const totalServers = input.racks.reduce((sum, r) => sum + r.serverCount, 0);

  // ─── Worst-case rack (RACK-03) — for OOB saturation + oversubscription ───
  // maxServersPerRack determines port requirements for the densest rack.
  // An empty rack array is rejected by schema, but guard with fallback 0.
  const maxServersPerRack = input.racks.length > 0
    ? Math.max(...input.racks.map(r => r.serverCount))
    : 0;

  // ─── Leaf Switches (SIZE-03) — 2 redundant ToR switches per rack ──────────
  const leafSwitches = racks * 2;

  // ─── Border Leaf Switches (WAN/uplink connectivity) ──────────────────────
  const borderLeafSwitches =
    input.borderLeafModel !== 'none' ? input.borderLeafCount : 0;

  // ─── Spine Switches (SIZE-04) — scales with leaf count ───────────────────
  // min 2 for redundancy; every leaf and border leaf takes one port on each spine
  const spineFacingLeafs = leafSwitches + borderLeafSwitches;
  // Every requested uplink is cabled: a leaf takes effectiveUplinks / spineSwitches ports on each
  // spine, so spines are added until that divides evenly and fits their ports (ADR-0011).
  // Runtime clamp: user cannot activate more uplinks than the model physically has (UPLN-02)
  const effectiveUplinks = Math.min(input.activeUplinksPerLeaf, LEAF.uplinkPorts);
  let spineSwitches = Math.max(2, Math.ceil(spineFacingLeafs / SPINE.downlinkPorts));
  // Beyond one spine's port count no spine count helps: SPINE_CAPACITY_EXCEEDED reports it.
  while (
    spineFacingLeafs <= SPINE.downlinkPorts &&
    spineSwitches < effectiveUplinks &&
    (effectiveUplinks % spineSwitches !== 0 ||
      leafSwitches * (effectiveUplinks / spineSwitches) + borderLeafSwitches > SPINE.downlinkPorts)
  ) {
    spineSwitches++;
  }

  // ─── OOB Switches (SIZE-05) ───────────────────────────────────────────────
  // Each rack needs: maxServersPerRack * portsPerServerBackend + 2 management ports (2 ToR leaf switches)
  // Using worst-case rack to ensure every rack's OOB needs are met.
  const oobPortsRequired = maxServersPerRack * input.portsPerServerBackend + 2;
  const oobSwitchesPerRack = Math.ceil(oobPortsRequired / OOB.downlinkPorts);
  const oobSwitches = racks * oobSwitchesPerRack;

  // ─── Network Racks (for spines + border leafs) ──────────────────────────
  const rackSizeU = parseInt(input.rackSize);
  const networkRacks = packRacks(closNetworkUnits({ spineSwitches, borderLeafSwitches, input }), rackSizeU).length;

  // ─── Cable Quantities (link model, not port sum) ──────────────────────────
  // Past a single tier's capacity (flagged below) a leaf gets at most one link per spine.
  const linksPerLeaf =
    spineFacingLeafs <= SPINE.downlinkPorts ? effectiveUplinks : Math.min(spineSwitches, effectiveUplinks);
  const leafSpineCables = leafSwitches * linksPerLeaf;
  const borderLeafCables = borderLeafSwitches * borderLinksPerSwitch(input.borderLeafModel, spineSwitches);
  // serverLeafCables: frontend port multiplier × totalServers (PORT-03)
  const serverLeafCables = totalServers * input.portsPerServerFrontend;
  // serverOobCables: backend port multiplier × servers + leaf switches (PORT-03)
  const serverOobCables = totalServers * input.portsPerServerBackend + leafSwitches;

  // ─── Transceivers (fiber only — 2 per cable link, type depends on speed) ──
  // Server-leaf links are 25G → SFP28; leaf-spine links are 100G → QSFP28
  const sfp28Count =
    input.cableType === 'fiber' ? 2 * serverLeafCables : 0;
  const qsfp28Count =
    input.cableType === 'fiber' ? 2 * (leafSpineCables + borderLeafCables) : 0;

  // ─── VLT Interconnect Cables ────────────────────────────────────────────
  // Each rack has a redundant leaf pair connected via VLT (2 QSFP28-DD cables per pair)
  const vltCables = racks * 2;

  // ─── Oversubscription Ratio ───────────────────────────────────────────────
  // (per-leaf frontend ports × server link speed) / (linksPerLeaf × leaf uplink speed)
  // Frontend cables split across the redundant leaf pair, so one leaf carries ceil(servers × ports / 2).
  // Uses worst-case rack and the uplinks cabled per leaf.
  const leafDownlinkPortsRequired = Math.ceil((maxServersPerRack * input.portsPerServerFrontend) / 2);
  const uplinkBandwidth = linksPerLeaf * (LEAF.uplinkSpeedGbE ?? 0);
  const oversubscriptionRatio =
    uplinkBandwidth > 0
      ? (leafDownlinkPortsRequired * LEAF.downlinkSpeedGbE) / uplinkBandwidth
      : 0;

  // ─── Switch Overhead U-height (POS-04) ───────────────────────────────────
  // All positioning modes keep leaves inside the server rack (rack-level positioning).
  // OOB (1U) + Leaf B + Leaf A at their catalog height, regardless of ToR/MoR/BoR.
  const overheadU = 1 + 2 * switchU(input.leafModel);

  // ─── Constraint Violations ───────────────────────────────────────────────
  const violations: ConstraintViolation[] = [];

  // SPINE_CAPACITY_EXCEEDED: more leafs than a single spine tier can connect
  if (spineFacingLeafs > SPINE.downlinkPorts) {
    violations.push({
      code: 'SPINE_CAPACITY_EXCEEDED',
      leafCount: spineFacingLeafs,
      maxLeafs: SPINE.downlinkPorts,
    });
  }

  // LEAF_PORT_SATURATION: servers x frontend ports split across the redundant pair exceed one leaf's downlinks
  if (leafDownlinkPortsRequired > LEAF.downlinkPorts) {
    violations.push({
      code: 'LEAF_PORT_SATURATION',
      required: leafDownlinkPortsRequired,
      available: LEAF.downlinkPorts,
    });
  }

  // UPLINK_PORT_SATURATION: the 2 VLT links take 100G ports too
  const uplinkPortsRequired = effectiveUplinks + 2;
  const uplinkPortsAvailable = LEAF.uplinkPorts + ('additionalUplinkPorts' in LEAF ? LEAF.additionalUplinkPorts : 0);
  if (LEAF.uplinkPorts > 0 && uplinkPortsRequired > uplinkPortsAvailable) {
    violations.push({
      code: 'UPLINK_PORT_SATURATION',
      required: uplinkPortsRequired,
      available: uplinkPortsAvailable,
    });
  }

  // OOB_PORT_SATURATION: OOB ports required exceed one switch's capacity
  // Uses maxServersPerRack (worst-case rack) for accurate saturation detection.
  if (oobPortsRequired > OOB.downlinkPorts) {
    violations.push({
      code: 'OOB_PORT_SATURATION',
      required: oobPortsRequired,
      available: OOB.downlinkPorts,
    });
  }

  // --- Cable Schedule (Phase 26, CABLE-01/02/05/06) ---
  const serverLeafSkuM = computeServerLeafLengthM({ rackHeightM, switchPositioning: input.switchPositioning });
  const leafSpineSkuM = computeLeafSpineLengthM({
    rackPitchMm: input.rackPitchMm,
    rackCount: racks,
    rackHeightM,
    racksAdjacent: input.racksAdjacent,
    patchPanelDistanceM: input.patchPanelDistanceM,
  });
  const vltSkuM = computeVltLengthM(rackHeightM);
  const recommendedCableLengthM = serverLeafSkuM; // backward compat: use server-leaf as primary recommendation

  // DAC_DISTANCE_ADVISORY (DAC-01, DAC-02): links between switches only, server cables stay in the rack
  const switchLinks = [{ lengthM: leafSpineSkuM, speedGbE: LEAF.uplinkSpeedGbE }];
  const overReach = input.cableType === 'DAC' ? worstLink(switchLinks, dacLimitM) : null;
  if (overReach) {
    violations.push({
      code: 'DAC_DISTANCE_ADVISORY',
      rackCount: racks,
      cableType: 'DAC',
      computedDistanceM: overReach.lengthM,
      dacLimitM: overReach.limitM,
    });
  }

  const aocOverReach = input.cableType === 'AOC' ? worstLink(switchLinks, aocLimitM) : null;
  if (aocOverReach) {
    violations.push({
      code: 'AOC_DISTANCE_ADVISORY',
      computedDistanceM: aocOverReach.lengthM,
      aocLimitM: aocOverReach.limitM,
    });
  }

  // SERVER_SPEED_MISMATCH: the selected server speed is not what the leaf's server ports run at
  const selectedGbE = parseInt(input.connectivityType, 10);
  if (selectedGbE !== LEAF.downlinkSpeedGbE) {
    violations.push({
      code: 'SERVER_SPEED_MISMATCH',
      model: input.leafModel,
      selectedGbE,
      actualGbE: LEAF.downlinkSpeedGbE,
    });
  }

  // RACK_CAPACITY_EXCEEDED: total device U-height exceeds rack physical size
  const uHeightInt = parseInt(input.serverUHeight, 10);
  for (let i = 0; i < input.racks.length; i++) {
    const usedU = overheadU + input.racks[i].serverCount * uHeightInt;
    if (usedU > rackSizeU) {
      violations.push({
        code: 'RACK_CAPACITY_EXCEEDED',
        rackNumber: i + 1,
        usedU,
        totalU: rackSizeU,
      });
    }
  }

  // --- Advisories (Phase 26, RACK-04) ---
  const advisories: Advisory[] = [];
  if (!input.racksAdjacent) {
    const longestLinkM = interRackCableLengthM(input.rackPitchMm, rackHeightM, false, input.patchPanelDistanceM);
    advisories.push({
      code: 'PATCH_PANEL_RECOMMENDED',
      computedDistanceM: longestLinkM,
      dacLimitM: dacLimitM(LEAF.uplinkSpeedGbE),
    });
  }

  return {
    racks,
    networkRacks,
    leafSwitches,
    spineSwitches,
    oobSwitches,
    borderLeafSwitches,
    leafSpineCables,
    borderLeafCables,
    serverLeafCables,
    serverOobCables,
    sfp28Count,
    qsfp28Count,
    vltCables,
    oversubscriptionRatio,
    switchPositioning: input.switchPositioning,
    recommendedCableLengthM,
    violations,
    advisories,
    input,
    cableSchedule: { serverLeafSkuM, leafSpineSkuM, vltSkuM },
  };
}
