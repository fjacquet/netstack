/**
 * FC Fibre Channel sizing engine.
 *
 * calculateFCBOM(input: FCSizingInput): FCNetworkBOM
 *
 * Five-step pure function:
 *   1. Server totals from racks array
 *   2. Per-fabric port demand (host + storage, split across dual fabrics)
 *   3. Effective ports via POD licensing model + switch count
 *   4. ISL count via bandwidth fan-in formula (NOT Ethernet uplink multiplier)
 *   5. Violations + final BOM assembly
 *
 * DUAL-FABRIC INVARIANT: fabricBSwitches is always identical to fabricASwitches.
 * Fabric A and Fabric B are symmetrical by design — they are never computed independently.
 *
 * @module fc-sizing
 */

import { FC_SWITCH_CATALOG } from '../catalog/brocade';
import { computeFCIslLengthM } from './cable-length';
import type { FCSizingInput } from '../schemas/fc-input';
import type { FCConstraintViolation, FCNetworkBOM } from '../schemas/fc-bom';

/** Broadcom recommended maximum host-to-storage fan-in ratio (SAN Design Guide, Nov 2025) */
export const FC_FAN_IN_MAX = 7;

// ─── Helper: POD License Calculation ──────────────────────────────────────────

/**
 * Compute the effective port count per switch and POD licenses required per switch.
 *
 * Directors (podLicenseUnit === 0) use all totalPorts as base-licensed — no POD licenses.
 * Fixed-port switches (G710, G720, G730, G820) start at basePorts; POD licenses unlock
 * additional ports in increments of podLicenseUnit, up to totalPorts.
 *
 * @param portsNeededPerSwitch - Device ports needed per switch (host + storage, not ISL)
 * @param basePorts - Ports active with factory license
 * @param totalPorts - Maximum ports available with full POD unlock
 * @param podLicenseUnit - Ports per POD license increment (0 for directors)
 * @returns effectivePorts and podLicensesRequired per switch
 */
function computeEffectivePorts(
  portsNeededPerSwitch: number,
  basePorts: number,
  totalPorts: number,
  podLicenseUnit: number,
): { effectivePorts: number; podLicensesRequired: number } {
  // Director branch: all ports are base-licensed, no POD model
  if (podLicenseUnit === 0) {
    return { effectivePorts: totalPorts, podLicensesRequired: 0 };
  }
  // Within base capacity: no POD licenses needed
  if (portsNeededPerSwitch <= basePorts) {
    return { effectivePorts: basePorts, podLicensesRequired: 0 };
  }
  // POD branch: unlock incremental port groups until demand is met or totalPorts reached
  const extraPortsNeeded = portsNeededPerSwitch - basePorts;
  const podCount = Math.ceil(extraPortsNeeded / podLicenseUnit);
  const effectivePorts = Math.min(basePorts + podCount * podLicenseUnit, totalPorts);
  return { effectivePorts, podLicensesRequired: podCount };
}

// ─── Helper: ISL Count ────────────────────────────────────────────────────────

/**
 * ISLs of one multi-switch fabric: enough bandwidth for the hosts at the fan-in ratio, and never
 * fewer than one per switch, so the switches form a ring that survives one link failure (ADR-0010).
 * Every ISL runs at the port speed, so bandwidth reduces to a ratio of port counts.
 */
const calculateIslCount = (hostPortsPerFabric: number, switchCount: number): number =>
  Math.max(switchCount, Math.ceil(hostPortsPerFabric / FC_FAN_IN_MAX));

// ─── Main Engine ───────────────────────────────────────────────────────────────

/**
 * Calculate the FC Bill of Materials for a Brocade FC deployment.
 *
 * Pure function — no side effects. All port arithmetic uses catalog fields from
 * FC_SWITCH_CATALOG; never hardcoded values. The returned FCNetworkBOM includes
 * required fields: podLicensesRequired, fanInRatio, islOversubscriptionRatio.
 *
 * @param input - Validated FC sizing parameters (FCSizingInput)
 * @returns FCNetworkBOM with all fields computed (never zero-value stub)
 */
export function calculateFCBOM(input: FCSizingInput): FCNetworkBOM {
  const SW = FC_SWITCH_CATALOG[input.fcSwitchModel];

  // ─── Step 1: Server totals ──────────────────────────────────────────────────
  const totalServers = input.racks.reduce((sum, r) => sum + r.serverCount, 0);

  // ─── Step 2: Per-fabric port demand ────────────────────────────────────────
  //
  // Dual-fabric splits HBA ports across A/B using ceil() so an odd port is never dropped.
  // Fabric B mirrors fabric A (dual-fabric invariant), so sizing is conservative for odd counts.
  // Example: hbaPortsPerServer=2 → 1 port per fabric per server (standard deployment).
  // Example: hbaPortsPerServer=3 → ceil(3/2)=2 ports per fabric per server.
  const hostPortsPerFabric = totalServers * Math.ceil(input.hbaPortsPerServer / 2);

  // Storage target ports split across both fabrics (ceil to avoid underprovisioning).
  const storagePortsPerFabric = Math.ceil(
    (input.storageArrayCount * input.storageTargetPorts) / 2,
  );

  // ─── Step 3: Effective ports and switch count (two-pass) ───────────────────
  //
  // Pass 1: Check if a single switch can handle total demand WITHOUT ISL reservation.
  // Single-switch fabrics have no inter-switch links — no ISL ports needed.
  const totalDemand = hostPortsPerFabric + storagePortsPerFabric;
  const { effectivePorts: fullEffectivePorts, podLicensesRequired: singleSwitchPodLicenses } =
    computeEffectivePorts(totalDemand, SW.basePorts, SW.totalPorts, SW.podLicenseUnit);

  const isSingleSwitch = totalDemand <= fullEffectivePorts;

  let fabricSwitchCount: number;
  if (isSingleSwitch) {
    // Single-switch fabric: no ISL ports needed, all effective ports are device ports
    fabricSwitchCount = 1;
  } else {
    // Pass 2: Multi-switch fabric — apply ISL port reservation and recompute
    const effectiveIslPerSwitchPass2 = Math.min(input.islPortsPerSwitch, SW.maxIslPorts);
    const devicePortsPerSwitch = Math.max(1, fullEffectivePorts - effectiveIslPerSwitchPass2);
    fabricSwitchCount = Math.max(1, Math.ceil(totalDemand / devicePortsPerSwitch));
  }

  // Licenses follow what each switch actually carries: its device share plus ISL ports.
  // Single-switch fabrics have no ISLs, so the pass-1 value stands.
  const podLicensesPerSwitch = isSingleSwitch
    ? singleSwitchPodLicenses
    : computeEffectivePorts(
        Math.ceil(totalDemand / fabricSwitchCount) +
          Math.min(input.islPortsPerSwitch, SW.maxIslPorts),
        SW.basePorts,
        SW.totalPorts,
        SW.podLicenseUnit,
      ).podLicensesRequired;

  // Total POD licenses: per-switch count × switches in both fabrics
  const podLicensesRequired = podLicensesPerSwitch * fabricSwitchCount * 2;

  // ─── Step 4: ISL count via bandwidth fan-in formula ────────────────────────
  //
  // ISLs only exist in multi-switch fabrics. Single-switch fabric = 0 ISLs.
  // ISL count follows the fan-in ratio (Broadcom 7:1 default), with at least a ring.
  // This is NOT the Ethernet uplink formula (switchCount × islPortsPerSwitch).
  const effectiveIslPerSwitch = fabricSwitchCount > 1
    ? Math.min(input.islPortsPerSwitch, SW.maxIslPorts)
    : 0;
  const islCount = fabricSwitchCount > 1
    ? calculateIslCount(hostPortsPerFabric, fabricSwitchCount)
    : 0;

  // ISL cables span both fabrics (one cable connects fabric A switch to fabric B switch)
  const islCables = islCount * 2;

  // ─── Step 5: Optics count ──────────────────────────────────────────────────
  //
  // 2 optics per cable (one at each end) × total links per fabric × 2 fabrics.
  const totalLinksPerFabric = hostPortsPerFabric + storagePortsPerFabric + islCount;
  const fcOpticsCount = totalLinksPerFabric * 2 * 2;

  // ─── Step 6: Ratios ────────────────────────────────────────────────────────
  const fanInRatio =
    storagePortsPerFabric > 0 ? hostPortsPerFabric / storagePortsPerFabric : 0;
  const islOversubscriptionRatio = islCount > 0 ? hostPortsPerFabric / islCount : 0;

  // ─── Step 7: Violations ────────────────────────────────────────────────────
  const violations: FCConstraintViolation[] = [];

  // FC_OVERSUBSCRIPTION_EXCEEDED: host-to-storage fan-in exceeds Broadcom 7:1 recommendation
  if (fanInRatio > FC_FAN_IN_MAX) {
    // Minimum total storage target ports (both fabrics) to satisfy the fan-in constraint
    const minStoragePorts = Math.ceil(hostPortsPerFabric / FC_FAN_IN_MAX) * 2;
    violations.push({
      code: 'FC_OVERSUBSCRIPTION_EXCEEDED',
      ratio: fanInRatio,
      maxRatio: FC_FAN_IN_MAX,
      minStoragePorts,
    });
  }

  // Unreachable with the current catalog (maxIslPorts < ports); guards future/overridden entries.
  // FC_PORT_SATURATION: scale-out cannot help — after ISL reservation no device ports remain
  // on a switch of this model. Plain demand > one switch's ports is handled by adding switches.
  if (
    fabricSwitchCount > 1 &&
    fullEffectivePorts <= Math.min(input.islPortsPerSwitch, SW.maxIslPorts)
  ) {
    violations.push({
      code: 'FC_PORT_SATURATION',
      requiredPorts: totalDemand,
      availablePorts: fullEffectivePorts,
    });
  }

  // FC_ISL_UNDERPROVISIONED: fabric-total ISLs supplied (each ISL uses a port on two switches)
  // is below what the fan-in formula requires. Single-switch fabrics have no ISLs by design.
  const islsSupplied = Math.floor((effectiveIslPerSwitch * fabricSwitchCount) / 2);
  if (fabricSwitchCount > 1 && islsSupplied < islCount) {
    violations.push({
      code: 'FC_ISL_UNDERPROVISIONED',
      islsAvailable: islsSupplied,
      islsRequired: islCount,
    });
  }

  // ─── Step 8: ISL cable length (Phase 26, CABLE-04) ─────────────────────────
  const islCableLengthSkuM = computeFCIslLengthM();

  // ─── Return FCNetworkBOM ───────────────────────────────────────────────────
  //
  // DUAL-FABRIC INVARIANT: fabricBSwitches === fabricASwitches (always)
  return {
    fabricASwitches: fabricSwitchCount,
    fabricBSwitches: fabricSwitchCount,
    hostPortsPerFabric,
    storagePortsPerFabric,
    islPortsPerFabric: islCount,
    switchPortsPerFabric: fullEffectivePorts,
    podLicensesRequired,
    fcOpticsCount,
    islCables,
    fanInRatio,
    islOversubscriptionRatio,
    violations,
    input,
    islCableLengthSkuM,
  };
}
