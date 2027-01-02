import { describe, expect, it } from 'vitest'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_FC_INPUT } from '@/domain/schemas/defaults'
import type { FCSizingInput } from '@/domain/schemas/fc-input'
import type { RackDevice } from '../types'
import { portCenter } from './deviceFace'
import { FACE_W, RACK_D, RACK_W, U, PLINTH, cableRoutes, mountOf } from './rackLayout'
import { type Rack, convergedRacks, fcRacks } from './rackRow'

const bom = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, racks: [{ serverCount: 18 }], hbaPortsPerServer: 2 })
const rack: Rack = convergedRacks(bom)[0]
const top = 2.4
const routes = cableRoutes(rack, top)
const device = (role: string) => rack.devices.find((d) => d.role === role) as RackDevice

describe('where equipment stands in a cabinet', () => {
  it('servers hang on the front rails, switches on the back ones with their ports towards the back', () => {
    const server = mountOf(device('server'))
    const leaf = mountOf(device('leaf'))
    expect(server.front).toBeGreaterThan(leaf.front)
    expect(leaf.back).toBeLessThan(server.back)
    expect(leaf.back - -RACK_D / 2).toBeLessThan(0.15)
    expect([server.portsAtBack, leaf.portsAtBack]).toEqual([false, true])
  })
})

describe('FC directors with their ports in front', () => {
  const input: FCSizingInput = { ...DEFAULT_FC_INPUT, racks: [{ serverCount: 10 }], fcSwitchModel: 'X7-8', directorPorts: 'front' }
  const [front] = fcRacks(calculateFCBOM(input))
  const [rear] = fcRacks(calculateFCBOM({ ...input, directorPorts: 'rear' }))
  const director = (r: Rack) => r.devices.find((d) => d.role === 'fc-switch') as RackDevice

  it('hang on the front rails; at the back otherwise', () => {
    expect(mountOf(director(front))).toMatchObject({ front: mountOf(device('server')).front, portsAtBack: false })
    expect(mountOf(director(rear))).toEqual(mountOf(device('leaf')))
  })

  it('changes nothing for small switches', () => {
    const [small] = fcRacks(calculateFCBOM({ ...input, fcSwitchModel: 'G720' }))
    expect(mountOf(director(small)).portsAtBack).toBe(true)
  })

  it('works in converged mode too', () => {
    const converged = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2, fcSwitchModel: 'X8-4', directorPorts: 'front' })
    const all = convergedRacks(converged).flatMap((r) => r.devices)
    expect(all.filter((d) => d.role.startsWith('fc-switch')).map((d) => mountOf(d).portsAtBack)).toEqual([false, false])
    expect(all.filter((d) => d.role === 'leaf').every((d) => mountOf(d).portsAtBack)).toBe(true)
  })

  it('their cables start on the front ports, pass beside the equipment and climb at the back', () => {
    const before = cableRoutes(rear, top)
    const after = cableRoutes(front, top)
    expect(after).toHaveLength(before.length)
    const storage = after.flatMap((r, i) => (r.cable.from === director(front) ? [{ ...r, before: before[i] }] : []))
    expect(storage.length).toBeGreaterThan(0)
    for (const { points: [port, turn, side, lane], before: b } of storage) {
      expect(port[0]).toBeCloseTo(-b.points[0][0]) // read from the other side
      expect(port[2]).toBe(mountOf(director(front)).front)
      expect(turn[2]).toBeGreaterThan(port[2])
      expect(turn[2]).toBeLessThan(RACK_D / 2)
      expect(Math.abs(side[0])).toBeGreaterThan(FACE_W / 2)
      expect(lane).toEqual(b.points[3])
    }
  })
})

describe('cable routes', () => {
  it('draws every cable of the rack', () => {
    expect(routes).toHaveLength(rack.cables.length)
  })

  it('starts each switch cable on a port drawn on the switch, one cable per port', () => {
    const leaf = device('leaf')
    const used = routes.flatMap(({ cable, points }) => [
      ...(cable.from === leaf ? [points[0]] : []),
      ...(cable.to === leaf ? [points[points.length - 1]] : []),
    ])
    expect(used.length).toBeGreaterThan(10)
    used.forEach((p, n) => {
      const { u, v } = portCenter(leaf, n)
      // The panel is read from behind, so its left side is at +x
      expect(p).toEqual([expect.closeTo((0.5 - u) * FACE_W), expect.closeTo(PLINTH + (leaf.uSlot - 1 + (1 - v) * leaf.uHeight) * U), mountOf(leaf).back])
    })
    expect(new Set(used.map((p) => p.join())).size).toBe(used.length)
  })

  it('climbs beside the equipment, inside the cabinet, so the ports stay visible', () => {
    for (const { points } of routes) {
      for (let k = 1; k < points.length; k++) {
        if (points[k][1] === points[k - 1][1]) continue
        expect(Math.abs(points[k][0])).toBeGreaterThan(FACE_W / 2)
        expect(Math.abs(points[k][0])).toBeLessThan(RACK_W / 2 - 0.025)
      }
      for (const p of points) expect(p[2]).toBeGreaterThan(-RACK_D / 2)
    }
  })

  it('leaves out cables of equipment that does not fit in the rack', () => {
    const short = { ...rack, rackU: 10 }
    for (const { cable } of cableRoutes(short, top)) {
      expect(cable.from.uSlot + cable.from.uHeight - 1).toBeLessThanOrEqual(10)
    }
  })
})
