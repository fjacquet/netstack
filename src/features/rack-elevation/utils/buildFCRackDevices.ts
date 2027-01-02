import { FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'
import type { RackDevice } from '../types'
import { layoutNetworkRacks, layoutServerRack } from './buildRackDevices'

type RawDevice = Omit<RackDevice, 'uSlot'>

/**
 * Fabric A switches, then Fabric B; port usage is the fabric's demand spread over its switches.
 * An ISL takes a port at each end.
 */
export function fcSwitches(fcBom: FCNetworkBOM): RawDevice[] {
  const model = fcBom.input.fcSwitchModel
  const spec = FC_SWITCH_CATALOG[model]
  const demand = fcBom.hostPortsPerFabric + fcBom.storagePortsPerFabric + 2 * fcBom.islPortsPerFabric
  const fabric = (name: 'A' | 'B', count: number): RawDevice[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `fc-net-${name.toLowerCase()}-${i}`,
      model,
      role: name === 'A' ? 'fc-switch' : 'fc-switch-b',
      label: `Fabric ${name} - ${model} #${i + 1}`,
      uHeight: spec.uHeight,
      usedPorts: Math.ceil(demand / count),
      totalPorts: spec.totalPorts,
      portsInFront: spec.formFactor === 'director' && fcBom.input.directorPorts === 'front',
    }))
  return [...fabric('A', fcBom.fabricASwitches), ...fabric('B', fcBom.fabricBSwitches)]
}

// Same placement as converged mode: with a single server rack, the FC switches sit in it.
// The FC form has no positioning choice, so switches are always at the top.

/** Devices of one server rack of an FC SAN design. */
export function buildFCServerRack(bom: FCNetworkBOM, rackIndex: number): RackDevice[] {
  const { racks, serverUHeight, rackSize } = bom.input
  return layoutServerRack(
    racks.length === 1 ? fcSwitches(bom) : [],
    rackIndex,
    racks[rackIndex]?.serverCount ?? 0,
    parseInt(serverUHeight, 10),
    'ToR',
    parseInt(rackSize, 10),
  )
}

/** Network racks of an FC SAN design, one entry per rack. */
export const buildFCNetworkRacks = (bom: FCNetworkBOM): RackDevice[][] =>
  bom.input.racks.length === 1 ? [] : layoutNetworkRacks(fcSwitches(bom), 'ToR', parseInt(bom.input.rackSize, 10))
