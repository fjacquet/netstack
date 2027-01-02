import { describe, expect, it } from 'vitest'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_FC_INPUT, DEFAULT_HPC_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import { closRacks, convergedRacks, fcRacks, floorPositions, hpcRacks, racksPerRow, rowsInFrontLimit, threeTierRacks, type Rack } from './rackRow'

const count = (racks: Rack[], role: string) => racks.flatMap((r) => r.devices).filter((d) => d.role === role).length

describe('racks of a design', () => {
  it('leaf-spine: every switch and server, server racks first', () => {
    const bom = calculateBOM(DEFAULT_ETH_INPUT)
    const racks = closRacks(bom)
    expect(racks.map((r) => [r.key, r.kind, r.number])).toEqual([['0', 'server', 1], ['1', 'server', 2], ['2', 'server', 3], ['net-0', 'network', 1]])
    expect([count(racks, 'leaf'), count(racks, 'spine'), count(racks, 'oob'), count(racks, 'server')]).toEqual([bom.leafSwitches, bom.spineSwitches, bom.oobSwitches, 48])
  })

  it('three-tier', () => {
    const bom = calculateThreeTierBOM(DEFAULT_THREE_TIER_INPUT)
    const racks = threeTierRacks(bom)
    expect(racks).toHaveLength(bom.racks + bom.networkRacks)
    expect([count(racks, 'access'), count(racks, 'aggregation'), count(racks, 'core')]).toEqual([bom.accessSwitches, bom.aggregationSwitches, bom.coreSwitches])
  })

  it('converged: FC switches of both fabrics', () => {
    const bom = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2 })
    const racks = convergedRacks(bom)
    expect(racks).toHaveLength(3 + bom.networkRacks)
    expect([count(racks, 'fc-switch'), count(racks, 'fc-switch-b')]).toEqual([bom.fcBom?.fabricASwitches, bom.fcBom?.fabricBSwitches])
  })

  it('FC: servers in their racks, both fabrics at the top of a network rack', () => {
    const bom = calculateFCBOM(DEFAULT_FC_INPUT)
    const racks = fcRacks(bom)
    expect(racks.map((r) => [r.key, r.kind, r.number])).toEqual([['0', 'server', 1], ['1', 'server', 2], ['2', 'server', 3], ['net-0', 'network', 1]])
    expect([count(racks, 'server'), count(racks, 'fc-switch'), count(racks, 'fc-switch-b')]).toEqual([48, bom.fabricASwitches, bom.fabricBSwitches])
    expect(racks[0].devices[0]).toMatchObject({ role: 'server', uSlot: 1 })
    expect(racks[3].devices.at(-1)?.uSlot).toBe(42)
  })

  it('FC: a single rack holds the switches too, above its servers', () => {
    const racks = fcRacks(calculateFCBOM({ ...DEFAULT_FC_INPUT, racks: [{ serverCount: 10 }] }))
    expect(racks.map((r) => r.key)).toEqual(['0'])
    expect([count(racks, 'server'), count(racks, 'fc-switch'), count(racks, 'fc-switch-b')]).toEqual([10, 1, 1])
  })

  it('FC: directors are shared out over as many network racks as they need', () => {
    const bom = calculateFCBOM({ ...DEFAULT_FC_INPUT, fcSwitchModel: 'X7-8', rackSize: '24U' })
    const network = fcRacks(bom).filter((r) => r.kind === 'network')
    expect(network).toHaveLength(bom.fabricASwitches + bom.fabricBSwitches)
    for (const r of network) expect(r.devices.reduce((sum, d) => sum + d.uHeight, 0)).toBeLessThanOrEqual(24)
  })

  it('HPC: compute racks use the keys of the rack list', () => {
    const bom = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const racks = hpcRacks(bom)
    expect(racks[0].key).toBe('srv-0')
    expect(racks.filter((r) => r.kind === 'server')).toHaveLength(8)
    expect(count(racks, 'spine')).toBe(bom.compute?.toOrder.spines)
  })
})

describe('floor positions', () => {
  it('centres a short row', () => {
    const p = floorPositions(3, 0.6)
    expect(p.map((q) => q.x)).toEqual([-0.6, 0, 0.6].map((x) => expect.closeTo(x)))
    expect(new Set(p.map((q) => q.z))).toEqual(new Set([0]))
  })

  it('starts another row behind an aisle, without two racks in one place', () => {
    const p = floorPositions(200, 0.6)
    expect(new Set(p.map((q) => `${q.x.toFixed(3)}/${q.z.toFixed(3)}`)).size).toBe(200)
    expect(p.filter((q) => q.z === 0)).toHaveLength(racksPerRow(200, 0.6))
    expect(p[racksPerRow(200, 0.6)].z).toBeLessThan(-3)
  })

  it('keeps up to 12 racks in one row, and large designs roughly square on the floor', () => {
    expect(new Set(floorPositions(12, 0.6).map((q) => q.z)).size).toBe(1)
    const p = floorPositions(200, 0.6)
    const width = Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x))
    const depth = -Math.min(...p.map((q) => q.z))
    expect(width / depth).toBeGreaterThan(0.7)
    expect(width / depth).toBeLessThan(1.5)
  })

  it('handles no rack', () => expect(floorPositions(0, 0.6)).toEqual([]))

  it('hides what stands in front of a back-row rack: the limit falls inside the aisle', () => {
    const p = floorPositions(20, 0.6)
    const limit = rowsInFrontLimit(p[14].z)
    expect(limit).toBeGreaterThan(p[14].z + 1.07 / 2) // the rack itself stays whole
    expect(limit).toBeLessThan(p[0].z - 1.07 / 2) // the front row is cut entirely
  })

  it('shows only fabric racks for an HPC design without server racks', () => {
    const racks = hpcRacks({ ...calculateHPCBOM(DEFAULT_HPC_INPUT), frontendBom: null })
    expect(racks.every((r) => r.kind === 'fabric')).toBe(true)
    expect(racks.length).toBeGreaterThan(0)
  })
})
