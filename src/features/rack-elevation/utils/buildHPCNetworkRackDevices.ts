import { HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import type { FabricBOM, HPCBOM } from '@/domain/schemas/hpc-bom'
import type { FabricInput } from '@/domain/schemas/hpc-input'
import type { RackDevice } from '../types'
import { positionDeviceGroup } from './buildRackDevices'

type RawDevice = Omit<RackDevice, 'uSlot'>

/** Expand `count` identical devices with sequential labels. */
const repeat = (count: number, make: (n: number) => RawDevice): RawDevice[] =>
  Array.from({ length: count }, (_, i) => make(i + 1))

/** One fabric's devices in order: leafs, aggregations, spines, UFM. Aggregations use the spine model. */
function fabricDevices(fabric: FabricBOM, input: FabricInput): RawDevice[] {
  const { leafs, aggregations, spines, ufmAppliances } = fabric.toOrder
  const switches = (role: 'leaf' | 'aggregation' | 'spine', model: FabricInput['leafModel'], count: number, name: string) =>
    repeat(count, (n) => ({
      id: `hpc-${fabric.fabric}-${role}-${n}`,
      model,
      role,
      label: `${fabric.fabric} ${name} ${n}`,
      uHeight: HPC_SWITCH_CATALOG[model].uHeight,
      usedPorts: 0,
      totalPorts: 0,
    }))
  return [
    ...switches('leaf', input.leafModel, leafs, 'Leaf'),
    ...switches('aggregation', input.spineModel, aggregations, 'Aggregation'),
    ...switches('spine', input.spineModel, spines, 'Spine'),
    ...repeat(ufmAppliances, (n) => ({
      id: `hpc-${fabric.fabric}-ufm-${n}`,
      model: 'UFM',
      role: 'access' as const,
      label: `${fabric.fabric} UFM ${n}`,
      uHeight: 1,
      usedPorts: 0,
      totalPorts: 0,
    })),
  ]
}

/** Greedy pack in order; a device never spans two racks. */
function packRacks(devices: RawDevice[], rackUnits: number): RawDevice[][] {
  return devices.reduce<{ racks: RawDevice[][]; used: number }>(
    ({ racks, used }, d) => {
      const fits = racks.length > 0 && used + d.uHeight <= rackUnits
      return fits
        ? { racks: [...racks.slice(0, -1), [...racks[racks.length - 1], d]], used: used + d.uHeight }
        : { racks: [...racks, [d]], used: d.uHeight }
    },
    { racks: [], used: 0 },
  ).racks
}

/**
 * Build HPC fabric network racks: to-order leafs, aggregations, spines and UFM (1U),
 * compute fabric first then storage, packed into as many racks as needed.
 * Returns [] when nothing is to be ordered.
 */
export function buildHPCNetworkRackDevices(bom: HPCBOM, rackUnits: number): RackDevice[][] {
  const devices = [
    ...(bom.compute ? fabricDevices(bom.compute, bom.input.compute) : []),
    ...(bom.storage && bom.input.storage ? fabricDevices(bom.storage, bom.input.storage) : []),
  ]
  return packRacks(devices, rackUnits).map((rack) => positionDeviceGroup(rack, 'BoR', rackUnits))
}
