import type { ConvergedBOM } from '@/domain/schemas/converged-bom'
import type { RackDevice } from '../types'
import { fcSwitches } from './buildFCRackDevices'
import { layoutNetworkRacks, layoutServerRack, networkSwitches, serverRackSwitches } from './buildRackDevices'
import { accessRackSwitches, threeTierNetworkSwitches } from './buildThreeTierRackDevices'

/** The engine's placement rule: with a single server rack, FC switches sit in it. */
const fcInServerRack = (bom: ConvergedBOM) => bom.input.racks.length === 1

/** Devices of one server rack, FC switches included when there is only one. */
export function buildConvergedServerRack(bom: ConvergedBOM, rackIndex: number): RackDevice[] {
  const { input } = bom
  const switches = bom.threeTierBom
    ? accessRackSwitches(bom.threeTierBom, rackIndex)
    : bom.ethernetBom ? serverRackSwitches(bom.ethernetBom, rackIndex) : []
  return layoutServerRack(
    bom.fcBom && fcInServerRack(bom) ? [...switches, ...fcSwitches(bom.fcBom)] : switches,
    rackIndex,
    input.racks[rackIndex]?.serverCount ?? 0,
    parseInt(input.serverUHeight, 10),
    input.switchPositioning,
    parseInt(input.rackSize, 10),
  )
}

/** Network racks, one entry per rack: Ethernet switches, then FC switches unless they sit in the server rack. */
export function buildConvergedNetworkRacks(bom: ConvergedBOM): RackDevice[][] {
  const ethernet = bom.threeTierBom
    ? threeTierNetworkSwitches(bom.threeTierBom)
    : bom.ethernetBom ? networkSwitches(bom.ethernetBom) : []
  const fc = bom.fcBom && !fcInServerRack(bom) ? fcSwitches(bom.fcBom) : []
  return layoutNetworkRacks([...ethernet, ...fc], bom.input.switchPositioning, parseInt(bom.input.rackSize, 10))
}
