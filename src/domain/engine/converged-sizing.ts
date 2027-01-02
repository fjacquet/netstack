/**
 * Converged sizing engine -- composes Ethernet/ThreeTier + FC engines.
 *
 * calculateConvergedBOM(input: ConvergedSizingInput): ConvergedBOM
 *
 * Pure function: same input always produces the same output.
 * COMPOSES existing engines -- does NOT rewrite or duplicate their logic.
 *
 * Key behavior (TENG-01):
 *   - topology='leaf-spine': calls calculateBOM() for the Ethernet portion (ethernetBom)
 *   - topology='three-tier': calls calculateThreeTierBOM() for the 3-tier portion (threeTierBom)
 *   - FC is independent of topology: calls calculateFCBOM() when hbaPortsPerServer > 0 (CONV-04)
 *   - Combines violations from the active topology engine + FC into a single array (CONV-05)
 */

import { calculateBOM } from './sizing';
import { calculateThreeTierBOM } from './three-tier-sizing';
import { calculateFCBOM } from './fc-sizing';
import { FC_SWITCH_CATALOG } from '../catalog/brocade';
import { closNetworkUnits, packRacks, switchU, threeTierNetworkUnits, unitsOf } from './rack-packing';
import type { SizingInput } from '../schemas/input';
import type { ThreeTierSizingInput } from '../schemas/three-tier-input';
import type { FCSizingInput } from '../schemas/fc-input';
import type { ConvergedSizingInput } from '../schemas/converged-input';
import type { ConvergedBOM } from '../schemas/converged-bom';
import type { NetworkBOM } from '../schemas/bom';
import type { ThreeTierBOM } from '../schemas/three-tier-bom';

/**
 * Extract SizingInput from ConvergedSizingInput.
 * Maps converged fields to the Ethernet (Clos) engine's expected shape.
 */
function toEthernetInput(input: ConvergedSizingInput): SizingInput {
  return {
    topology: input.topology ?? 'leaf-spine',
    racks: input.racks,
    portsPerServerFrontend: input.portsPerServerFrontend,
    portsPerServerBackend: input.portsPerServerBackend,
    connectivityType: input.connectivityType,
    cableType: input.cableType,
    // Clos-specific
    activeUplinksPerLeaf: input.activeUplinksPerLeaf,
    leafModel: input.leafModel,
    spineModel: input.spineModel,
    // Three-tier fields (carried through for type completeness)
    accessModel: input.accessModel,
    activeUplinksPerAccess: input.activeUplinksPerLeaf, // reuse leaf uplinks for access
    aggregationModel: input.aggregationModel,
    activeUplinksPerAggregation: input.activeUplinksPerAggregation,
    coreModel: input.coreModel,
    // Shared
    borderLeafModel: input.borderLeafModel,
    borderLeafCount: input.borderLeafCount,
    rackSize: input.rackSize,
    serverUHeight: input.serverUHeight,
    switchPositioning: input.switchPositioning,
    // Brownfield toggles
    existingSpinesDeployed: input.existingSpinesDeployed ?? false,
    existingCoreDeployed: input.existingCoreDeployed ?? false,
    // Geometry fields (v6.0 Physical Planning)
    rackPitchMm: input.rackPitchMm,
    racksAdjacent: input.racksAdjacent,
    patchPanelDistanceM: input.patchPanelDistanceM,
  };
}

/**
 * Extract ThreeTierSizingInput from ConvergedSizingInput.
 * Maps converged fields to the three-tier engine's expected shape.
 * activeUplinksPerLeaf is reused as activeUplinksPerAccess (same purpose).
 */
function toThreeTierInput(input: ConvergedSizingInput): ThreeTierSizingInput {
  return {
    racks: input.racks,
    portsPerServerFrontend: input.portsPerServerFrontend,
    portsPerServerBackend: input.portsPerServerBackend,
    connectivityType: input.connectivityType,
    cableType: input.cableType,
    accessModel: input.accessModel,
    activeUplinksPerAccess: input.activeUplinksPerLeaf, // reuse leaf uplinks for access
    aggregationModel: input.aggregationModel,
    activeUplinksPerAggregation: input.activeUplinksPerAggregation,
    coreModel: input.coreModel,
    borderLeafModel: input.borderLeafModel,
    borderLeafCount: input.borderLeafCount,
    rackSize: input.rackSize,
    serverUHeight: input.serverUHeight,
    switchPositioning: input.switchPositioning,
    existingCoreDeployed: input.existingCoreDeployed ?? false,
    // Geometry fields (v6.0 Physical Planning)
    rackPitchMm: input.rackPitchMm,
    racksAdjacent: input.racksAdjacent,
    patchPanelDistanceM: input.patchPanelDistanceM,
  };
}

/**
 * Extract FCSizingInput from ConvergedSizingInput.
 * Maps converged fields to the FC engine's expected shape.
 * IMPORTANT: hbaPortsPerServer is passed as-is -- caller must ensure > 0.
 */
function toFCInput(input: ConvergedSizingInput): FCSizingInput {
  return {
    racks: input.racks,
    hbaPortsPerServer: input.hbaPortsPerServer,
    storageTargetPorts: input.storageTargetPorts,
    storageArrayCount: input.storageArrayCount,
    fcSwitchModel: input.fcSwitchModel,
    islPortsPerSwitch: input.islPortsPerSwitch,
    rackSize: input.rackSize,
    serverUHeight: input.serverUHeight,
    preferredGeneration: input.preferredGeneration,
    directorPorts: input.directorPorts,
  };
}

/**
 * Calculate a combined topology + FC Bill of Materials.
 *
 * Pure function: composes topology engine (Clos or Three-Tier) and FC engine.
 * Topology selector (TENG-01):
 *   - 'leaf-spine': ethernetBom populated, threeTierBom null
 *   - 'three-tier': threeTierBom populated, ethernetBom null
 * FC is independent: hbaPortsPerServer > 0 enables FC regardless of topology.
 *
 * @param input - Validated converged sizing parameters
 * @returns ConvergedBOM with topology sub-BOM, optional FC sub-BOM, and combined violations
 */
export function calculateConvergedBOM(input: ConvergedSizingInput): ConvergedBOM {
  const topology = input.topology ?? 'leaf-spine';

  // ── Topology branching (TENG-01) ───────────────────────────────────────────
  let ethernetBom: NetworkBOM | null = null;
  let threeTierBom: ThreeTierBOM | null = null;

  if (topology === 'three-tier') {
    threeTierBom = calculateThreeTierBOM(toThreeTierInput(input));
  } else {
    ethernetBom = calculateBOM(toEthernetInput(input));
  }

  // ── FC is independent of topology (CONV-04) ───────────────────────────────
  const fcEnabled = input.hbaPortsPerServer > 0;
  const fcBom = fcEnabled ? calculateFCBOM(toFCInput(input)) : null;

  // ── Combine violations from active topology engine + FC (CONV-05) ──────────
  const violations = [
    ...(ethernetBom?.violations ?? []),
    ...(threeTierBom?.violations ?? []),
    ...(fcBom?.violations ?? []),
  ];

  // ── FC switch placement (user decision) ────────────────────────────────────
  // 1 rack: FC switches sit in the server rack. 2+ racks: they go in network racks.
  const rackSizeU = parseInt(input.rackSize, 10);
  const fcSwitches = fcBom
    ? unitsOf(fcBom.fabricASwitches + fcBom.fabricBSwitches, FC_SWITCH_CATALOG[input.fcSwitchModel].uHeight)
    : [];

  let networkRacks = (threeTierBom ?? ethernetBom)?.networkRacks ?? 0;
  if (fcSwitches.length > 0 && input.racks.length === 1) {
    // Same per-rack overhead as the child engines (ADR-0014): OOB + the leaf or access pair
    const overheadU = 1 + 2 * switchU(threeTierBom ? input.accessModel : input.leafModel);
    const fcU = fcSwitches.reduce((sum, d) => sum + d.uHeight, 0);
    const usedU = overheadU + input.racks[0].serverCount * parseInt(input.serverUHeight, 10) + fcU;
    if (usedU > rackSizeU) {
      // Replace the child engine's rack-1 entry (which lacks FC U) rather than duplicating it
      const idx = violations.findIndex((v) => v.code === 'RACK_CAPACITY_EXCEEDED' && v.rackNumber === 1);
      const replacement = { code: 'RACK_CAPACITY_EXCEEDED' as const, rackNumber: 1, usedU, totalU: rackSizeU };
      if (idx >= 0) violations[idx] = replacement;
      else violations.push(replacement);
    }
  } else if (fcSwitches.length > 0) {
    const ethernetSwitches = threeTierBom
      ? threeTierNetworkUnits(threeTierBom)
      : ethernetBom ? closNetworkUnits(ethernetBom) : [];
    networkRacks = packRacks([...ethernetSwitches, ...fcSwitches], rackSizeU).length;
  }

  return {
    topology,
    ethernetBom,
    threeTierBom,
    fcBom,
    violations,
    networkRacks,
    input,
  };
}
