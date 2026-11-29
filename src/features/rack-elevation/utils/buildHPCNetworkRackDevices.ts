import { HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import { coreSwitch, dragonflyGroup, podSpine, railCore, railLabel, railLeaf, suLabel } from '@/domain/engine/hpc/rail-groups'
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
function fabricDevices(fabric: FabricBOM, plane?: number, includeLeafs = true, includeUpper = true): RawDevice[] {
  const share = (n: number) => (plane ? n / fabric.planes : n)
  const leafs = includeLeafs ? share(fabric.toOrder.leafs) : 0
  const aggregations = includeUpper ? share(fabric.toOrder.aggregations) : 0
  const spines = includeUpper ? share(fabric.toOrder.spines) : 0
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

/**
 * Rail fabric: one device group per SU group of to-order leafs (ids `…-su{g}-r{r}`); with 3 levels one
 * per pod of spines (`…-pod{p}-s{s}`) then the core (`…-core-g{g}-{j}`); then the remaining devices.
 * Each group starts a new rack. Groups number after the existing devices.
 */
function railSegments(fabric: FabricBOM, rail: NonNullable<FabricBOM['rail']>, plane?: number): RawDevice[][] {
  const share = (n: number) => (plane ? n / fabric.planes : n)
  const first = share(fabric.existing.leafs)
  const idPrefix = plane ? `hpc-${fabric.fabric}-p${plane}` : `hpc-${fabric.fabric}`
  const labelPrefix = plane ? `${fabric.fabric} plane ${plane}` : fabric.fabric
  const leafs = Array.from({ length: share(fabric.toOrder.leafs) }, (_, i) => railLeaf(rail, first + i))
  const part = (l: ReturnType<typeof railLeaf>) => (rail.leafsPerRailPerGroup > 1 ? `-${l.part}` : '')
  const groups = [...new Set(leafs.map((l) => l.group))]
  const core = railCore(fabric)
  const switchAt = (id: string, label: string, role: 'aggregation' | 'spine'): RawDevice => ({
    id: `${idPrefix}-${id}`,
    model: fabric.spineModel,
    role,
    label: `${labelPrefix} ${label}`,
    uHeight: HPC_SWITCH_CATALOG[fabric.spineModel].uHeight,
    usedPorts: 0,
    totalPorts: 0,
  })
  const toOrderIndexes = (tier: 'aggregations' | 'spines') =>
    Array.from({ length: share(fabric.toOrder[tier]) }, (_, i) => share(fabric.existing[tier]) + i)
  const podSpines = core ? toOrderIndexes('aggregations').map((i) => podSpine(core, i)) : []
  const pods = [...new Set(podSpines.map((s) => s.pod))]
  return [
    ...groups.map((g) =>
      leafs.filter((l) => l.group === g).map((l) => ({
        id: `${idPrefix}-su${g}-r${l.rail}${part(l)}`,
        model: fabric.leafModel,
        role: 'leaf' as const,
        label: `${labelPrefix} ${suLabel(rail, g)} ${railLabel(rail, l)}`,
        uHeight: HPC_SWITCH_CATALOG[fabric.leafModel].uHeight,
        usedPorts: 0,
        totalPorts: 0,
      })),
    ),
    ...pods.map((p) =>
      podSpines.filter((s) => s.pod === p).map((s) => switchAt(`pod${p}-s${s.slot}`, `Pod ${p} S${s.slot}`, 'aggregation')),
    ),
    core
      ? toOrderIndexes('spines').map((i) => {
          const c = coreSwitch(core, i)
          return switchAt(`core-g${c.group}-${c.part}`, `Core G${c.group}.${c.part}`, 'spine')
        })
      : [],
    fabricDevices(fabric, plane, false, !core),
  ].filter((s) => s.length > 0)
}

/**
 * Dragonfly+ fabric: one device group per group holding its to-order leafs (`…-g{g}-l{n}`) then spines
 * (`…-g{g}-s{n}`), numbered after the existing devices; then the remaining devices (UFM).
 */
function dragonflySegments(fabric: FabricBOM, df: NonNullable<FabricBOM['dragonfly']>, plane?: number): RawDevice[][] {
  const share = (n: number) => (plane ? n / fabric.planes : n)
  const idPrefix = plane ? `hpc-${fabric.fabric}-p${plane}` : `hpc-${fabric.fabric}`
  const labelPrefix = plane ? `${fabric.fabric} plane ${plane}` : fabric.fabric
  const at = (tier: 'leafs' | 'spines', per: number) =>
    Array.from({ length: share(fabric.toOrder[tier]) }, (_, i) => dragonflyGroup(share(fabric.existing[tier]) + i, per))
  const device = (role: 'leaf' | 'spine', letter: 'l' | 's', s: { group: number; slot: number }): RawDevice => {
    const model = role === 'leaf' ? fabric.leafModel : fabric.spineModel
    return {
      id: `${idPrefix}-g${s.group}-${letter}${s.slot}`,
      model,
      role,
      label: `${labelPrefix} Group ${s.group} ${letter.toUpperCase()}${s.slot}`,
      uHeight: HPC_SWITCH_CATALOG[model].uHeight,
      usedPorts: 0,
      totalPorts: 0,
    }
  }
  const leafs = at('leafs', df.leafsPerGroup)
  const spines = at('spines', df.spinesPerGroup)
  const groups = [...new Set([...leafs, ...spines].map((s) => s.group))]
  return [
    ...groups.map((g) => [
      ...leafs.filter((s) => s.group === g).map((s) => device('leaf', 'l', s)),
      ...spines.filter((s) => s.group === g).map((s) => device('spine', 's', s)),
    ]),
    fabricDevices(fabric, plane, false, false),
  ].filter((s) => s.length > 0)
}

/** Racks are packed per segment: a fat-tree fabric is one segment. */
const fabricSegments = (fabric: FabricBOM, plane?: number): RawDevice[][] =>
  fabric.rail
    ? railSegments(fabric, fabric.rail, plane)
    : fabric.dragonfly
      ? dragonflySegments(fabric, fabric.dragonfly, plane)
      : [fabricDevices(fabric, plane)]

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

/** One device group per plane, so no rack mixes planes; a single-plane fabric is one group. */
const fabricGroups = (fabric: FabricBOM): RawDevice[][] =>
  fabric.planes === 1
    ? fabricSegments(fabric)
    : Array.from({ length: fabric.planes }, (_, i) => fabricSegments(fabric, i + 1)).flat()

/**
 * Build HPC fabric network racks: to-order leafs, aggregations, spines and UFM (1U),
 * compute fabric first then storage, packed into as many racks as needed.
 * Compute and storage share racks only when every fabric has one plane and no rail or Dragonfly+;
 * otherwise each fabric is packed separately and each plane or SU group starts a new rack.
 * Returns [] when nothing is to be ordered.
 */
export function buildHPCNetworkRackDevices(bom: HPCBOM, rackUnits: number): RackDevice[][] {
  const fabrics = [bom.compute, bom.storage].filter((f): f is FabricBOM => f !== null)
  const groups = fabrics.every((f) => f.planes === 1 && !f.rail && !f.dragonfly)
    ? [fabrics.flatMap((f) => fabricDevices(f))]
    : fabrics.flatMap(fabricGroups)
  return groups.flatMap((g) => packRacks(g, rackUnits))
    .map((rack) => positionDeviceGroup(rack, 'BoR', rackUnits))
}
