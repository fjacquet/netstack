/**
 * Every rack of a design as plain data for the 3D view, and where each stands on the floor.
 * Devices come from the same builders as the 2D view; keys match the rack list of each tab.
 */
import { FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import type { ConvergedBOM } from '@/domain/schemas/converged-bom'
import type { NetworkBOM } from '@/domain/schemas/bom'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import type { RackDevice } from '../types'
import { buildConvergedNetworkRacks, buildConvergedServerRack } from '../utils/buildConvergedRackDevices'
import { buildFCNetworkRacks, buildFCServerRack } from '../utils/buildFCRackDevices'
import { buildHPCNetworkRackDevices } from '../utils/buildHPCNetworkRackDevices'
import { buildNetworkRackDevices, buildRackDevices } from '../utils/buildRackDevices'
import { buildThreeTierNetworkRackDevices, buildThreeTierRackDevices } from '../utils/buildThreeTierRackDevices'

import { type Cable, closCables, fcCables, hpcCables, threeTierCables } from './rackCables'

export type Rack = {
  /** Value of this rack in the tab's rack list */
  key: string
  kind: 'server' | 'network' | 'fabric'
  /** 1-based number within its kind */
  number: number
  rackU: number
  devices: RackDevice[]
  /** Cables leaving the devices of this rack, drawn at the back */
  cables: Cable[]
}

/** Large FC chassis, which some sites mount with the ports in front */
export const isDirector = (d: RackDevice): boolean =>
  (d.role === 'fc-switch' || d.role === 'fc-switch-b') && FC_SWITCH_CATALOG[d.model as keyof typeof FC_SWITCH_CATALOG]?.formFactor === 'director'

type BareRack = Omit<Rack, 'cables'>

/** Give each rack the cables that start from its devices. */
function wire(racks: BareRack[], cables: Cable[]): Rack[] {
  const rackOf = new Map(racks.flatMap((r, i) => r.devices.map((d): [RackDevice, number] => [d, i])))
  const wired = racks.map((r): Rack => ({ ...r, cables: [] }))
  for (const c of cables) {
    const i = rackOf.get(c.from)
    if (i !== undefined) wired[i].cables.push(c)
  }
  return wired
}

const serverRacks = (count: number, rackU: number, build: (i: number) => RackDevice[], prefix = ''): BareRack[] =>
  Array.from({ length: count }, (_, i) => ({ key: `${prefix}${i}`, kind: 'server', number: i + 1, rackU, devices: build(i) }))

const otherRacks = (kind: 'network' | 'fabric', racks: RackDevice[][], rackU: number): BareRack[] =>
  racks.map((devices, i) => ({ key: `net-${i}`, kind, number: i + 1, rackU, devices }))

export function closRacks(bom: NetworkBOM): Rack[] {
  const rackU = parseInt(bom.input.rackSize, 10)
  const racks = [...serverRacks(bom.racks, rackU, (i) => buildRackDevices(bom, i)), ...otherRacks('network', buildNetworkRackDevices(bom), rackU)]
  return wire(racks, closCables(bom, racks))
}

export function threeTierRacks(bom: ThreeTierBOM): Rack[] {
  const rackU = parseInt(bom.input.rackSize, 10)
  const racks = [...serverRacks(bom.racks, rackU, (i) => buildThreeTierRackDevices(bom, i)), ...otherRacks('network', buildThreeTierNetworkRackDevices(bom), rackU)]
  return wire(racks, threeTierCables(bom, racks))
}

export function convergedRacks(bom: ConvergedBOM): Rack[] {
  const rackU = parseInt(bom.input.rackSize, 10)
  const racks = [
    ...serverRacks(bom.input.racks.length, rackU, (i) => buildConvergedServerRack(bom, i)),
    ...otherRacks('network', buildConvergedNetworkRacks(bom), rackU),
  ]
  return wire(racks, [
    ...(bom.ethernetBom ? closCables(bom.ethernetBom, racks) : []),
    ...(bom.threeTierBom ? threeTierCables(bom.threeTierBom, racks) : []),
    ...(bom.fcBom ? fcCables(bom.fcBom, racks) : []),
  ])
}

export function fcRacks(bom: FCNetworkBOM): Rack[] {
  const rackU = parseInt(bom.input.rackSize, 10)
  const racks = [
    ...serverRacks(bom.input.racks.length, rackU, (i) => buildFCServerRack(bom, i)),
    ...otherRacks('network', buildFCNetworkRacks(bom), rackU),
  ]
  return wire(racks, fcCables(bom, racks))
}

export function hpcRacks(bom: HPCBOM): Rack[] {
  const rackU = parseInt(bom.input.rackSize, 10)
  const { frontendBom } = bom
  const racks = [
    ...(frontendBom ? serverRacks(frontendBom.racks, rackU, (i) => buildRackDevices(frontendBom, i), 'srv-') : []),
    ...otherRacks('fabric', buildHPCNetworkRackDevices(bom, rackU), rackU),
  ]
  return wire(racks, hpcCables(bom, racks))
}

const ROW_MIN = 12
/** Rack depth plus an aisle wide enough to stand back and see a whole rack */
const ROW_DEPTH_M = 4.2

/** Up to 12 racks stand in one row; larger designs get longer rows, so the room stays roughly square. */
export const racksPerRow = (count: number, pitchM: number): number =>
  Math.max(ROW_MIN, Math.ceil(Math.sqrt((count * ROW_DEPTH_M) / pitchM)))

/** While a rack of a back row is in front of the camera, everything beyond this z is hidden: mid-aisle. */
export const rowsInFrontLimit = (rackZ: number): number => rackZ + ROW_DEPTH_M / 2

/** Floor positions in metres: x along the row, z towards the viewer; the first row stands at z = 0. */
export function floorPositions(count: number, pitchM: number): { x: number; z: number }[] {
  const perRow = racksPerRow(count, pitchM)
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, count - row * perRow)
    return { x: ((i % perRow) - (inRow - 1) / 2) * pitchM, z: row === 0 ? 0 : -row * ROW_DEPTH_M }
  })
}
