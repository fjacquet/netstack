import { describe, expect, it } from 'vitest'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { DEFAULT_CONVERGED_INPUT } from '@/domain/schemas/defaults'
import type { RackDevice } from '../types'
import { portCenter } from './deviceFace'
import { FACE_W, RACK_D, RACK_W, U, PLINTH, cableRoutes, mountOf } from './rackLayout'
import { type Rack, convergedRacks } from './rackRow'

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
