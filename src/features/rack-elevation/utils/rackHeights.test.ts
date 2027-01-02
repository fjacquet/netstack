/** Rack drawings against the engines: real switch heights, no overlap, one entry per network rack. */
import { describe, it, expect } from 'vitest'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import { buildRackDevices, buildNetworkRackDevices } from './buildRackDevices'
import { buildThreeTierNetworkRackDevices, buildThreeTierRackDevices } from './buildThreeTierRackDevices'
import type { RackDevice } from '../types'

const racks = (n: number, serverCount = 16) => Array.from({ length: n }, () => ({ serverCount }))
const slots = (devices: RackDevice[]) =>
  devices.flatMap((d) => Array.from({ length: d.uHeight }, (_, i) => d.uSlot + i))
const expectNoOverlap = (devices: RackDevice[]) => {
  const used = slots(devices)
  expect(new Set(used).size).toBe(used.length)
}

describe('switch heights in racks', () => {
  it('2U leafs count as 2U in the rack capacity check', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, leafModel: 'S5296F-ON', racks: racks(1, 39) })
    expect(bom.violations).toContainEqual({ code: 'RACK_CAPACITY_EXCEEDED', rackNumber: 1, usedU: 44, totalU: 42 })
  })

  it('2U leafs are drawn 2U tall at the top of the rack', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, leafModel: 'S5296F-ON' })
    const placed = buildRackDevices(bom, 0).filter((d) => d.role !== 'server').map((d) => [d.label, d.uSlot, d.uHeight])
    expect(placed).toEqual([['OOB Management', 38, 1], ['Leaf B (ToR)', 39, 2], ['Leaf A (ToR)', 41, 2]])
  })

  it('tall servers never overlap mid-rack switches', () => {
    const clos = calculateBOM({ ...DEFAULT_ETH_INPUT, switchPositioning: 'MoR', serverUHeight: '2U', racks: racks(1, 12) })
    expectNoOverlap(buildRackDevices(clos, 0))
    const tt = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, switchPositioning: 'MoR', serverUHeight: '2U', racks: racks(1, 12) })
    expectNoOverlap(buildThreeTierRackDevices(tt, 0))
  })
})

describe('a rack the engine accepts is drawn inside the rack', () => {
  const sizes = [['24U', 24], ['42U', 42], ['50U', 50]] as const
  const heights = [['1U', 1], ['2U', 2], ['4U', 4], ['8U', 8]] as const

  it.each(['S5248F-ON', 'S5296F-ON'] as const)('%s, filled with servers of any height, at any positioning', (leafModel) => {
    const overhead = leafModel === 'S5296F-ON' ? 5 : 3
    for (const [rackSize, rackU] of sizes) {
      for (const [serverUHeight, serverU] of heights) {
        for (const switchPositioning of ['ToR', 'MoR', 'BoR'] as const) {
          const full = Math.floor((rackU - overhead) / serverU)
          const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, leafModel, rackSize, serverUHeight, switchPositioning, racks: racks(1, full) })
          expect(bom.violations.some((v) => v.code === 'RACK_CAPACITY_EXCEEDED')).toBe(false)
          const used = slots(buildRackDevices(bom, 0))
          expect(new Set(used).size).toBe(used.length)
          expect(Math.min(...used)).toBeGreaterThanOrEqual(1)
          expect(Math.max(...used)).toBeLessThanOrEqual(rackU)
        }
      }
    }
  })
})

describe('network racks', () => {
  it('three-tier: counts and draws the same racks', () => {
    const bom = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, racks: racks(150), rackSize: '24U' })
    expect([bom.aggregationSwitches, bom.coreSwitches, bom.networkRacks]).toEqual([20, 3, 2])
    const drawn = buildThreeTierNetworkRackDevices(bom)
    expect(drawn).toHaveLength(2)
    for (const rack of drawn) {
      expectNoOverlap(rack)
      expect(Math.max(...slots(rack))).toBeLessThanOrEqual(24)
      expect(Math.min(...slots(rack))).toBeGreaterThanOrEqual(1)
    }
    expect(drawn.flat()).toHaveLength(23)
  })

  it('leaf-spine: draws one entry per network rack', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, borderLeafModel: 'S5296F-ON', borderLeafCount: 2 })
    const drawn = buildNetworkRackDevices(bom)
    expect(drawn).toHaveLength(bom.networkRacks)
    expect(drawn.flat().map((d) => d.uHeight)).toEqual([1, 1, 2, 2])
  })
})
