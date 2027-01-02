/**
 * Three-Tier sizing engine -- pure function with no side effects.
 *
 * calculateThreeTierBOM(input: ThreeTierSizingInput): ThreeTierBOM
 *
 * All port counts reference SWITCH_CATALOG constants -- never hardcoded inline.
 * Formulas implement the Dell Core/Aggregation/Access reference design:
 *   - Two redundant ToR access switches per rack (TENG-02)
 *   - Aggregation tier scales with access uplink demand (TENG-03)
 *   - Core tier scales with aggregation uplink demand (TENG-04)
 *   - Per-boundary oversubscription ratios (TENG-05)
 *   - Cable BOM for all inter-tier links (TENG-06)
 *
 * Symmetric port handling for Z-series: uplinkPorts=0 means total ports are split
 * logically between uplink and downlink based on user-specified uplink counts.
 */

import { SWITCH_CATALOG } from '../catalog/hardware';
import { packRacks, switchU, threeTierNetworkUnits } from './rack-packing';
import { aocLimitM, dacLimitM, worstLink, deriveRackHeightM, computeThreeTierLengthsM, interRackCableLengthM } from './cable-length';
import { borderLinksPerSwitch } from './sizing';
import type { SwitchSpec } from '../catalog/types';
import type { ThreeTierSizingInput } from '../schemas/three-tier-input';
import type { ThreeTierBOM } from '../schemas/three-tier-bom';
import type { ThreeTierConstraintViolation } from '../schemas/three-tier-bom';
import type { Advisory } from '../schemas/bom';

// OOB model is fixed (not selectable)
const OOB = SWITCH_CATALOG['S3248T-ON'];

/**
 * Calculate the full Bill of Materials for a Dell three-tier (Core/Aggregation/Access) deployment.
 *
 * Pure function: same input always produces the same output. No side effects.
 *
 * @param input - Validated three-tier sizing parameters
 * @returns Complete ThreeTierBOM with switch counts, cable quantities, and violations
 */
export function calculateThreeTierBOM(input: ThreeTierSizingInput): ThreeTierBOM {
  // --- Dynamic model selection from input ---
  // Cast to SwitchSpec to access optional fields (uplinkSpeedGbE, uHeight) uniformly
  const ACCESS: SwitchSpec = SWITCH_CATALOG[input.accessModel];
  const AGGR: SwitchSpec = SWITCH_CATALOG[input.aggregationModel];
  const CORE: SwitchSpec = SWITCH_CATALOG[input.coreModel];

  // --- Rack Count -- derived from racks array length ---
  const racks = input.racks.length;

  // --- Cable Length Geometry (Phase 26) ---
  const rackHeightM = deriveRackHeightM(input.rackSize);

  // --- Server Totals -- derived from racks array ---
  const totalServers = input.racks.reduce((sum, r) => sum + r.serverCount, 0);

  // --- Worst-case rack -- for OOB saturation + oversubscription ---
  const maxServersPerRack = input.racks.length > 0
    ? Math.max(...input.racks.map(r => r.serverCount))
    : 0;

  // --- TENG-02: Access Switches = 2 redundant ToR switches per rack ---
  const accessSwitches = racks * 2;

  // --- Effective uplinks per access switch ---
  // For switches with dedicated uplinks (S5248F-ON etc): min(user, uplinkPorts)
  // For symmetric switches (Z9264F-ON with uplinkPorts=0): min(user, downlinkPorts)
  const accessMaxUplinks = ACCESS.uplinkPorts > 0 ? ACCESS.uplinkPorts : ACCESS.downlinkPorts;
  const effectiveUplinksPerAccess = Math.min(input.activeUplinksPerAccess, accessMaxUplinks);

  // --- Effective uplinks per aggregation switch ---
  // All aggregation models are symmetric (uplinkPorts=0) or have explicit uplinks
  const aggrMaxUplinks = AGGR.uplinkPorts > 0 ? AGGR.uplinkPorts : AGGR.downlinkPorts;
  const effectiveUplinksPerAggr = Math.min(input.activeUplinksPerAggregation, aggrMaxUplinks);

  // --- Effective aggregation downlinks ---
  // Downlinks available after reserving uplink ports
  const effectiveAggrDownlinks = AGGR.downlinkPorts - effectiveUplinksPerAggr;

  // --- TENG-03: Aggregation Switches ---
  // ceil(totalAccessUplinks / effectiveAggrDownlinks), min 2 for redundancy
  const totalAccessUplinks = accessSwitches * effectiveUplinksPerAccess;
  const aggregationSwitches = effectiveAggrDownlinks > 0
    ? Math.max(2, Math.ceil(totalAccessUplinks / effectiveAggrDownlinks))
    : 2;

  // --- TENG-04: Core Switches ---
  // Smallest count (min 2 for redundancy) whose ports hold every aggregation and border leaf uplink.
  // Core has no upstream, so all ports are downlinks. A border leaf links once to each core switch,
  // so its demand grows with the count, up to its uplink ports.
  const totalAggrUplinks = aggregationSwitches * effectiveUplinksPerAggr;
  const borderLeafSwitches = input.borderLeafModel !== 'none' ? input.borderLeafCount : 0;
  const coreDemand = (cores: number): number =>
    totalAggrUplinks + borderLeafSwitches * borderLinksPerSwitch(input.borderLeafModel, cores);
  let coreSwitches = 2;
  while (coreSwitches * CORE.downlinkPorts < coreDemand(coreSwitches)) coreSwitches++;
  const borderLeafCables = coreDemand(coreSwitches) - totalAggrUplinks;

  // --- OOB Switches ---
  const oobPortsRequired = maxServersPerRack * input.portsPerServerBackend + 2;
  const oobSwitchesPerRack = Math.ceil(oobPortsRequired / OOB.downlinkPorts);
  const oobSwitches = racks * oobSwitchesPerRack;

  // --- Network Racks ---
  const rackSizeU = parseInt(input.rackSize);
  const networkRacks = packRacks(
    threeTierNetworkUnits({ aggregationSwitches, coreSwitches, borderLeafSwitches, input }),
    rackSizeU,
  ).length;

  // --- TENG-06: Cable BOM ---
  const serverAccessCables = totalServers * input.portsPerServerFrontend;
  const accessAggrCables = accessSwitches * effectiveUplinksPerAccess;
  const aggrCoreCables = aggregationSwitches * effectiveUplinksPerAggr;
  const serverOobCables = totalServers * input.portsPerServerBackend + accessSwitches;
  const vltCables = racks * 2;

  // --- TENG-05: Oversubscription Ratios ---
  // Access uplink speed: use uplinkSpeedGbE if available, else downlinkSpeedGbE (symmetric)
  const accessUplinkSpeed = ACCESS.uplinkSpeedGbE ?? ACCESS.downlinkSpeedGbE;
  // Frontend cables split across the redundant access pair: one switch carries ceil(servers x ports / 2)
  const accessDownlinkPortsRequired = Math.ceil((maxServersPerRack * input.portsPerServerFrontend) / 2);
  const accessDownlinkBandwidth = accessDownlinkPortsRequired * ACCESS.downlinkSpeedGbE;
  const accessUplinkBandwidth = effectiveUplinksPerAccess * accessUplinkSpeed;
  const accessToAggrOversubscription = accessUplinkBandwidth > 0
    ? accessDownlinkBandwidth / accessUplinkBandwidth
    : 0;

  // Aggregation oversubscription: cabled access-uplink load per aggr switch vs its uplink bandwidth
  const aggrDownlinkBandwidth = (totalAccessUplinks / aggregationSwitches) * accessUplinkSpeed;
  const aggrUplinkBandwidth = effectiveUplinksPerAggr * (AGGR.uplinkSpeedGbE ?? AGGR.downlinkSpeedGbE);
  const aggrToCoreOversubscription = aggrUplinkBandwidth > 0
    ? aggrDownlinkBandwidth / aggrUplinkBandwidth
    : 0;

  // --- Transceivers (fiber only -- 2 per cable link) ---
  const isFiber = input.cableType === 'fiber';
  // Each tier's optic follows its link speed: 25G -> SFP28, 100G -> QSFP28, 400G -> QSFP56-DD
  const aggrCoreSpeed = AGGR.uplinkSpeedGbE ?? AGGR.downlinkSpeedGbE;
  const sfp28Count = isFiber && ACCESS.downlinkSpeedGbE === 25 ? 2 * serverAccessCables : 0;
  const qsfp28Count =
    (isFiber && ACCESS.downlinkSpeedGbE === 100 ? 2 * serverAccessCables : 0) +
    (isFiber && accessUplinkSpeed === 100 ? 2 * accessAggrCables : 0) +
    (isFiber && aggrCoreSpeed === 100 ? 2 * aggrCoreCables : 0) +
    (isFiber ? 2 * borderLeafCables : 0); // every border leaf model has 100G uplinks
  const qsfp56ddCount = isFiber && aggrCoreSpeed === 400 ? 2 * aggrCoreCables : 0;

  // --- Cable Schedule (Phase 26, CABLE-03) ---
  const { serverAccessSkuM, accessAggregationSkuM, aggregationCoreSkuM } = computeThreeTierLengthsM({
    rackPitchMm: input.rackPitchMm,
    rackCount: racks,
    rackHeightM,
    switchPositioning: input.switchPositioning,
    racksAdjacent: input.racksAdjacent,
    patchPanelDistanceM: input.patchPanelDistanceM,
  });
  const recommendedCableLengthM = serverAccessSkuM; // backward compat

  // --- Constraint Violations ---
  const violations: ThreeTierConstraintViolation[] = [];

  // AGGREGATION_CAPACITY_EXCEEDED
  const totalAggrDownlinks = aggregationSwitches * effectiveAggrDownlinks;
  if (totalAccessUplinks > totalAggrDownlinks) {
    violations.push({
      code: 'AGGREGATION_CAPACITY_EXCEEDED',
      accessUplinks: totalAccessUplinks,
      aggrDownlinks: totalAggrDownlinks,
    });
  }

  // CORE_CAPACITY_EXCEEDED
  const totalCoreDownlinks = coreSwitches * CORE.downlinkPorts;
  if (coreDemand(coreSwitches) > totalCoreDownlinks) {
    violations.push({
      code: 'CORE_CAPACITY_EXCEEDED',
      aggrUplinks: coreDemand(coreSwitches),
      coreDownlinks: totalCoreDownlinks,
    });
  }

  // ACCESS_PORT_SATURATION: servers x frontend ports split across the redundant pair exceed one access switch's downlinks
  // Symmetric models (uplinkPorts=0) share ports between uplinks and downlinks
  const accessDownlinksAvailable =
    ACCESS.uplinkPorts === 0 ? ACCESS.downlinkPorts - effectiveUplinksPerAccess : ACCESS.downlinkPorts;
  if (accessDownlinkPortsRequired > accessDownlinksAvailable) {
    violations.push({
      code: 'ACCESS_PORT_SATURATION',
      required: accessDownlinkPortsRequired,
      available: accessDownlinksAvailable,
    });
  }

  // UPLINK_PORT_SATURATION: the 2 VLT links take 100G ports too
  const uplinkPortsRequired = effectiveUplinksPerAccess + 2;
  const uplinkPortsAvailable = ACCESS.uplinkPorts + (ACCESS.additionalUplinkPorts ?? 0);
  if (ACCESS.uplinkPorts > 0 && uplinkPortsRequired > uplinkPortsAvailable) {
    violations.push({
      code: 'UPLINK_PORT_SATURATION',
      required: uplinkPortsRequired,
      available: uplinkPortsAvailable,
    });
  }

  // OOB_PORT_SATURATION
  if (oobPortsRequired > OOB.downlinkPorts) {
    violations.push({
      code: 'OOB_PORT_SATURATION',
      required: oobPortsRequired,
      available: OOB.downlinkPorts,
    });
  }

  // DAC_DISTANCE_ADVISORY (DAC-01, DAC-02): links between switches only, server cables stay in the rack
  const switchLinks = [
    { lengthM: accessAggregationSkuM, speedGbE: accessUplinkSpeed },
    { lengthM: aggregationCoreSkuM, speedGbE: aggrCoreSpeed },
  ];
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

  // SERVER_SPEED_MISMATCH: the selected server speed is not what the access's server ports run at
  const selectedGbE = parseInt(input.connectivityType, 10);
  if (selectedGbE !== ACCESS.downlinkSpeedGbE) {
    violations.push({
      code: 'SERVER_SPEED_MISMATCH',
      model: input.accessModel,
      selectedGbE,
      actualGbE: ACCESS.downlinkSpeedGbE,
    });
  }

  // RACK_CAPACITY_EXCEEDED
  // Switch overhead per rack: OOB(1U) + 2 access switches (1U each typically, 2U for Z9264F-ON)
  const overheadU = 1 + 2 * switchU(input.accessModel); // OOB(1U) + 2 * access switch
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
      dacLimitM: dacLimitM(accessUplinkSpeed),
    });
  }

  return {
    racks,
    networkRacks,
    accessSwitches,
    aggregationSwitches,
    coreSwitches,
    oobSwitches,
    borderLeafSwitches,
    serverAccessCables,
    accessAggrCables,
    aggrCoreCables,
    borderLeafCables,
    serverOobCables,
    vltCables,
    sfp28Count,
    qsfp28Count,
    qsfp56ddCount,
    accessToAggrOversubscription,
    aggrToCoreOversubscription,
    switchPositioning: input.switchPositioning,
    recommendedCableLengthM,
    violations,
    advisories,
    input,
    cableSchedule: { serverAccessSkuM, accessAggregationSkuM, aggregationCoreSkuM },
  };
}
