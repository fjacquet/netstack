import { describe, expect, it } from 'vitest'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_FC_INPUT } from '@/domain/schemas/defaults'
import type { RackDevice } from '../types'
import { portCenter } from './deviceFace'
import { FACE_W, RACK_D, RACK_W, U, PLINTH, cableRoutes, mountOf } from './rackLayout'
import { type Rack, convergedRacks, fcRacks, isDirector } from './rackRow'

const bom = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, racks: [{ serverCount: 18 }], hbaPortsPerServer: 2 })
const rack: Rack = convergedRacks(bom)[0]
const top = 2.4
const routes = cableRoutes(rack, top, false)
const device = (role: string) => rack.devices.find((d) => d.role === role) as RackDevice

describe('where equipment stands in a cabinet', () => {
  it('servers hang on the front rails, switches on the back ones with their ports towards the back', () => {
    const server = mountOf(device('server'), false)
    const leaf = mountOf(device('leaf'), false)
    expect(server.front).toBeGreaterThan(leaf.front)
    expect(leaf.back).toBeLessThan(server.back)
    expect(leaf.back - -RACK_D / 2).toBeLessThan(0.15)
    expect([server.portsAtBack, leaf.portsAtBack]).toEqual([false, true])
  })
})

describe('FC directors, ports in front or at the back', () => {
  const [single] = fcRacks(calculateFCBOM({ ...DEFAULT_FC_INPUT, racks: [{ serverCount: 10 }], fcSwitchModel: 'X7-8' }))
  const director = single.devices.find((d) => d.role === 'fc-switch') as RackDevice

  it('only the chassis are directors', () => {
    expect(isDirector(director)).toBe(true)
    expect([device('fc-switch'), device('leaf'), device('server')].map(isDirector)).toEqual([false, false, false])
  })

  it('turns the directors only', () => {
    expect(mountOf(director, false).portsAtBack).toBe(true)
    expect(mountOf(director, true)).toEqual({ ...mountOf(director, true), portsAtBack: false, front: mountOf(device('server'), false).front })
    for (const role of ['fc-switch', 'leaf', 'server']) expect(mountOf(device(role), true)).toEqual(mountOf(device(role), false))
  })

  it('cables start on the front ports, pass beside the equipment and climb at the back as before', () => {
    const before = cableRoutes(single, top, false)
    const after = cableRoutes(single, top, true)
    expect(after).toHaveLength(before.length)
    after.forEach(({ cable, points }, i) => {
      if (cable.from !== director) return
      const { u } = portCenter(director, 0)
      const [port, turn, side, lane] = points
      expect(port[2]).toBe(mountOf(director, true).front)
      if (i === after.findIndex((r) => r.cable.from === director || r.cable.to === director)) expect(port[0]).toBeCloseTo((u - 0.5) * FACE_W)
      expect(turn[2]).toBeGreaterThan(port[2])
      expect(turn[2]).toBeLessThan(RACK_D / 2)
      expect(Math.abs(side[0])).toBeGreaterThan(FACE_W / 2)
      expect(lane).toEqual([side[0], side[1], before[i].points[3][2]])
    })
    expect(after.filter((r) => r.cable.from === director).length).toBeGreaterThan(0)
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
      expect(p).toEqual([expect.closeTo((0.5 - u) * FACE_W), expect.closeTo(PLINTH + (leaf.uSlot - 1 + (1 - v) * leaf.uHeight) * U), mountOf(leaf, false).back])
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
    for (const { cable } of cableRoutes(short, top, false)) {
      expect(cable.from.uSlot + cable.from.uHeight - 1).toBeLessThanOrEqual(10)
    }
  })
})
