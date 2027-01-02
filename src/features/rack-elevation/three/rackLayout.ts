/**
 * Where equipment and cables stand inside a cabinet, in metres; the rack faces +z.
 * Servers hang on the front rails. Switches hang on the back rails, turned round: their ports face
 * the back, where the servers' connectors are. FC directors can have their ports in front instead.
 */
import type { RackDevice } from '../types'
import { SERVER_REAR_PORTS, portCenter, portGrid, serverPortCenter } from './deviceFace'
import { CABLE_COLORS, type Cable, type CableKind } from './rackCables'
import { type Rack, isDirector } from './rackRow'

export const U = 0.04445
export const RACK_W = 0.6
export const RACK_D = 1.07
export const PLINTH = 0.08
export const HEADER = 0.13
export const FACE_W = 0.4826
/** Front of the servers, slightly behind the cabinet front */
export const FACE_Z = RACK_D / 2 - 0.06
/** Port side of the switches, leaving room behind for the cables */
export const PORTS_Z = -RACK_D / 2 + 0.12
const SERVER_D = 0.78
const SWITCH_D = 0.5

export function mountOf(d: RackDevice, directorsFront: boolean): { front: number; back: number; portsAtBack: boolean } {
  if (d.role === 'server') return { front: FACE_Z, back: FACE_Z - SERVER_D, portsAtBack: false }
  return directorsFront && isDirector(d)
    ? { front: FACE_Z, back: FACE_Z - SWITCH_D, portsAtBack: false }
    : { front: PORTS_Z + SWITCH_D, back: PORTS_Z, portsAtBack: true }
}

/** Devices beyond the rack are covered by the capacity alert, as in 2D. */
export const fitsRack = (d: RackDevice, rackU: number): boolean => d.uSlot >= 1 && d.uSlot + d.uHeight - 1 <= rackU

export type Point = [x: number, y: number, z: number]

/** Side of the cabinet where each kind of cable climbs; +1 is on the left seen from behind */
const SIDE: Record<CableKind, 1 | -1> = { data: 1, vlt: 1, uplink: -1, oob: -1, fc: -1, fabric: -1 }
const STEP = 0.0064
const COLUMNS = 5
/** Depths a bundle fills between the equipment and the cabinet side: behind the back rails first, then past them */
const LAYERS = [
  ...Array.from({ length: 16 }, (_, k) => -RACK_D / 2 + 0.014 + k * STEP),
  ...Array.from({ length: 22 }, (_, k) => PORTS_Z + 0.028 + k * STEP),
]

/** Path of every cable of a rack: out of its port, to the side, along the side, and into the other port or the tray. */
export function cableRoutes(rack: Rack, trayY: number, directorsFront: boolean): { cable: Cable; points: Point[] }[] {
  const used = new Map<RackDevice, number>()
  /** Next free port, and how far away from it the cable turns to the side */
  const connect = (d: RackDevice): { port: Point; turnZ: number } => {
    const n = used.get(d) ?? 0
    used.set(d, n + 1)
    const isServer = d.role === 'server'
    // shortcut: more cables than drawn ports share ports, until large chassis show all of theirs
    const { u, v } = isServer ? serverPortCenter(d, n) : portCenter(d, n % portGrid(d).count)
    const column = isServer ? n % SERVER_REAR_PORTS : Math.floor((n % portGrid(d).count) / portGrid(d).rows)
    const { front, back, portsAtBack } = mountOf(d, directorsFront)
    const inFront = !isServer && !portsAtBack
    return {
      port: [(inFront ? u - 0.5 : 0.5 - u) * FACE_W, PLINTH + (d.uSlot - 1 + (1 - v) * d.uHeight) * U, inFront ? front : back],
      turnZ: inFront ? front + 0.012 + (column % 24) * 0.0018 : PORTS_Z - 0.015 - (column % 24) * 0.0035,
    }
  }

  const cables = rack.cables.filter((c) => fitsRack(c.from, rack.rackU) && (c.to === 'up' || fitsRack(c.to, rack.rackU)))
  // Each kind starts a new layer of its side, so colours do not mix
  const lane = new Map<Cable, { x: number; z: number }>()
  const next = { 1: 0, [-1]: 0 } as Record<1 | -1, number>
  for (const kind of Object.keys(CABLE_COLORS) as CableKind[]) {
    const side = SIDE[kind]
    next[side] = Math.ceil(next[side] / COLUMNS) * COLUMNS
    for (const c of cables) {
      if (c.kind !== kind) continue
      const n = next[side]++
      lane.set(c, { x: side * (FACE_W / 2 + 0.0038 + (n % COLUMNS) * STEP), z: LAYERS[Math.floor(n / COLUMNS) % LAYERS.length] })
    }
  }

  return cables.map((cable) => {
    const { x, z } = lane.get(cable) as { x: number; z: number }
    const toLane = (d: RackDevice): Point[] => {
      const { port, turnZ } = connect(d)
      return [port, [port[0], port[1], turnZ], [x, port[1], turnZ], [x, port[1], z]]
    }
    return { cable, points: [...toLane(cable.from), ...(cable.to === 'up' ? [[x, trayY, z] as Point] : toLane(cable.to).reverse())] }
  })
}
