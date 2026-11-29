import { HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import type { FabricBOM, HPCBOM } from '@/domain/schemas/hpc-bom'
import type { RackDevice } from '../types'
import { positionDeviceGroup } from './buildRackDevices'

type RawDevice = Omit<RackDevice, 'uSlot'>

/** Expand `count` identical devices with sequential labels. */
const repeat = (count: number, make: (n: number) => RawDevice): RawDevice[] =>
  Array.from({ length: count }, (_, i) => make(i + 1))

/**
 * One fabric's devices in order: leafs, aggregations, spines, UFM. Aggregations use the spine model.
 * With `plane` set, counts are one plane's share (totals divide evenly) and ids/labels carry the plane.
 */
function fabricDevices(fabric: FabricBOM, plane?: number): RawDevice[] {
  const share = (n: number) => (plane ? n / fabric.planes : n)
  const leafs = share(fabric.toOrder.leafs)
  const aggregations = share(fabric.toOrder.aggregations)
  const spines = share(fabric.toOrder.spines)
  const ufmAppliances = share(fabric.toOrder.ufmAppliances)
  const idPrefix = plane ? `hpc-${fabric.fabric}-p${plane}` : `hpc-${fabric.fabric}`
  const labelPrefix = plane ? `${fabric.fabric} plane ${plane}` : fabric.fabric
  const switches = (role: 'leaf' | 'aggregation' | 'spine', model: FabricBOM['leafModel'], count: number, name: string) =>
    repeat(count, (n) => ({
      id: `${idPrefix}-${role}-${n}`,
      model,
      role,
      label: `${labelPrefix} ${name} ${n}`,
      uHeight: HPC_SWITCH_CATALOG[model].uHeight,
      usedPorts: 0,
      totalPorts: 0,
    }))
  return [
    ...switches('leaf', fabric.leafModel, leafs, 'Leaf'),
    ...switches('aggregation', fabric.spineModel, aggregations, 'Aggregation'),
    ...switches('spine', fabric.spineModel, spines, 'Spine'),
    ...repeat(ufmAppliances, (n) => ({
      id: `${idPrefix}-ufm-${n}`,
      model: 'UFM',
      role: 'ufm' as const,
      label: `${labelPrefix} UFM ${n}`,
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

/** One device group per plane, so no rack mixes planes. */
const planeGroups = (fabric: FabricBOM): RawDevice[][] =>
  Array.from({ length: fabric.planes }, (_, i) => fabricDevices(fabric, i + 1))

/**
 * Build HPC fabric network racks: to-order leafs, aggregations, spines and UFM (1U),
 * compute fabric first then storage, packed into as many racks as needed.
 * Returns [] when nothing is to be ordered.
 */
export function buildHPCNetworkRackDevices(bom: HPCBOM, rackUnits: number): RackDevice[][] {
  // Single-plane fabrics share racks (as before); each plane of a multi-plane fabric starts a new rack.
  const fabrics = [bom.compute, bom.storage].filter((f): f is FabricBOM => f !== null)
  const single = fabrics.filter((f) => f.planes === 1).flatMap((f) => fabricDevices(f))
  const groups = [single, ...fabrics.filter((f) => f.planes > 1).flatMap(planeGroups)]
  return groups.flatMap((g) => packRacks(g, rackUnits))
    .map((rack) => positionDeviceGroup(rack, 'BoR', rackUnits))
}
