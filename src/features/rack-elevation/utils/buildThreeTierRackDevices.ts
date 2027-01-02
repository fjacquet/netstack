import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { switchU } from '@/domain/engine/rack-packing'
import type { RackDevice } from '../types'
import { layoutNetworkRacks, layoutServerRack } from './buildRackDevices'

type RawDevice = Omit<RackDevice, 'uSlot'>

/** OOB, Access B and Access A of a server rack, bottom to top. */
export function accessRackSwitches(bom: ThreeTierBOM, rackIndex: number): RawDevice[] {
  const { accessModel, switchPositioning: positioning } = bom.input
  const accessSpec = SWITCH_CATALOG[accessModel]
  const oobSpec = SWITCH_CATALOG['S3248T-ON']
  const serverCount = bom.input.racks[rackIndex]?.serverCount ?? 0
  return [
    {
      id: `rack-${rackIndex}-oob-0`,
      model: 'S3248T-ON',
      role: 'oob',
      label: 'OOB Management',
      uHeight: 1,
      usedPorts: serverCount * bom.input.portsPerServerBackend + 2,
      totalPorts: oobSpec.downlinkPorts,
    },
    {
      id: `rack-${rackIndex}-access-1`,
      model: accessModel,
      role: 'access',
      label: `Access B (${positioning})`,
      uHeight: switchU(accessModel),
      usedPorts: serverCount,
      totalPorts: accessSpec.downlinkPorts,
    },
    {
      id: `rack-${rackIndex}-access-0`,
      model: accessModel,
      role: 'access',
      label: `Access A (${positioning})`,
      uHeight: switchU(accessModel),
      usedPorts: serverCount,
      totalPorts: accessSpec.downlinkPorts,
    },
  ]
}

/** Devices of one server rack: access pair, OOB and servers, placed like the leaf-spine racks. */
export function buildThreeTierRackDevices(bom: ThreeTierBOM, rackIndex: number): RackDevice[] {
  return layoutServerRack(
    accessRackSwitches(bom, rackIndex),
    rackIndex,
    bom.input.racks[rackIndex]?.serverCount ?? 0,
    parseInt(bom.input.serverUHeight, 10),
    bom.input.switchPositioning,
    parseInt(bom.input.rackSize, 10),
  )
}

/** Network racks of a three-tier design, one entry per rack. */
export const buildThreeTierNetworkRackDevices = (bom: ThreeTierBOM): RackDevice[][] =>
  layoutNetworkRacks(threeTierNetworkSwitches(bom), bom.input.switchPositioning, parseInt(bom.input.rackSize, 10))

/** Aggregation, core, then border leafs: the packing order the engine counts with. */
export function threeTierNetworkSwitches(bom: ThreeTierBOM): RawDevice[] {
  const aggrSpec = SWITCH_CATALOG[bom.input.aggregationModel]
  const coreSpec = SWITCH_CATALOG[bom.input.coreModel]
  const rawDevices: RawDevice[] = []

  // Aggregation switches
  for (let i = 0; i < bom.aggregationSwitches; i++) {
    rawDevices.push({
      id: `net-aggr-${i}`,
      model: bom.input.aggregationModel,
      role: 'aggregation',
      label: `Aggregation ${i + 1}`,
      uHeight: switchU(bom.input.aggregationModel),
      usedPorts: Math.ceil(bom.accessSwitches * bom.input.activeUplinksPerAccess / bom.aggregationSwitches),
      totalPorts: aggrSpec.downlinkPorts,
    })
  }

  // Core switches
  for (let i = 0; i < bom.coreSwitches; i++) {
    rawDevices.push({
      id: `net-core-${i}`,
      model: bom.input.coreModel,
      role: 'core',
      label: `Core ${i + 1}${bom.input.existingCoreDeployed ? ' (existing)' : ''}`,
      uHeight: switchU(bom.input.coreModel),
      usedPorts: Math.ceil(bom.aggregationSwitches * bom.input.activeUplinksPerAggregation / bom.coreSwitches),
      totalPorts: coreSpec.downlinkPorts,
    })
  }

  // Border leaf switches (if any)
  if (bom.borderLeafSwitches > 0 && bom.input.borderLeafModel !== 'none') {
    const borderSpec = SWITCH_CATALOG[bom.input.borderLeafModel]
    for (let i = 0; i < bom.borderLeafSwitches; i++) {
      rawDevices.push({
        id: `net-border-${i}`,
        model: bom.input.borderLeafModel,
        role: 'border',
        label: `Border Leaf ${i + 1}`,
        uHeight: switchU(bom.input.borderLeafModel),
        usedPorts: 0,
        totalPorts: borderSpec.downlinkPorts,
      })
    }
  }

  return rawDevices
}
