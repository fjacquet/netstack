import { describe, expect, it } from 'vitest'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_FC_INPUT, DEFAULT_HPC_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import type { Cable } from './rackCables'
import { type Rack, closRacks, convergedRacks, fcRacks, hpcRacks, threeTierRacks } from './rackRow'

const all = (racks: Rack[]): Cable[] => racks.flatMap((r) => r.cables)
/** Cable ends leaving a role through the top of its rack; both ends of a link between racks are drawn. */
const up = (racks: Rack[], role: string, kind: Cable['kind']) =>
  all(racks).filter((c) => c.to === 'up' && c.from.role === role && c.kind === kind).length
const inside = (racks: Rack[], kind: Cable['kind']) => all(racks).filter((c) => c.to !== 'up' && c.kind === kind).length
const border = { borderLeafModel: 'S5248F-ON', borderLeafCount: 2 } as const

describe('cables drawn behind the racks match the parts list', () => {
  it('leaf-spine', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, ...border, portsPerServerFrontend: 3, portsPerServerBackend: 2, racks: [{ serverCount: 5 }, { serverCount: 0 }, { serverCount: 7 }] })
    const racks = closRacks(bom)
    expect(inside(racks, 'data')).toBe(bom.serverLeafCables)
    expect(inside(racks, 'oob')).toBe(bom.serverOobCables)
    expect(inside(racks, 'vlt')).toBe(bom.vltCables)
    expect(up(racks, 'leaf', 'uplink')).toBe(bom.leafSpineCables)
    expect(up(racks, 'border', 'uplink')).toBe(bom.borderLeafCables)
    expect(up(racks, 'spine', 'uplink')).toBe(bom.leafSpineCables + bom.borderLeafCables)
  })

  it('leaf-spine: server links are split over both leafs', () => {
    const racks = closRacks(calculateBOM({ ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 8 }] }))
    const ends = all(racks).filter((c) => c.kind === 'data').map((c) => (c.to === 'up' ? '' : c.to.id))
    expect(ends.filter((id) => id.endsWith('leaf-0'))).toHaveLength(4)
    expect(ends.filter((id) => id.endsWith('leaf-1'))).toHaveLength(4)
  })

  it('three-tier', () => {
    const bom = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...border })
    const racks = threeTierRacks(bom)
    expect(inside(racks, 'data')).toBe(bom.serverAccessCables)
    expect(up(racks, 'access', 'uplink')).toBe(bom.accessAggrCables)
    expect(up(racks, 'aggregation', 'uplink')).toBe(bom.accessAggrCables + bom.aggrCoreCables)
    expect(up(racks, 'core', 'uplink')).toBe(bom.aggrCoreCables + bom.borderLeafCables)
  })

  it('converged: FC stays in the rack with one server rack, and leaves it otherwise', () => {
    const one = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, racks: [{ serverCount: 6 }], hbaPortsPerServer: 2 })
    expect(inside(convergedRacks(one), 'fc')).toBe((one.fcBom?.hostPortsPerFabric ?? 0) * 2)
    const many = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2, fcSwitchModel: 'G710', storageTargetPorts: 32 })
    const fc = many.fcBom
    if (!fc) throw new Error('FC expected')
    const racks = convergedRacks(many)
    expect(up(racks, 'server', 'fc')).toBe(fc.hostPortsPerFabric * 2)
    expect(up(racks, 'fc-switch', 'fc') + up(racks, 'fc-switch-b', 'fc')).toBe((fc.hostPortsPerFabric + fc.storagePortsPerFabric + 2 * fc.islPortsPerFabric) * 2)
  })

  it('FC SAN: host, storage and ISL cables of both fabrics', () => {
    const one = calculateFCBOM({ ...DEFAULT_FC_INPUT, racks: [{ serverCount: 6 }] })
    expect(inside(fcRacks(one), 'fc')).toBe(one.hostPortsPerFabric * 2)
    expect(up(fcRacks(one), 'fc-switch', 'fc')).toBe(one.storagePortsPerFabric)
    const many = calculateFCBOM({ ...DEFAULT_FC_INPUT, fcSwitchModel: 'G710', hbaPortsPerServer: 3, storageTargetPorts: 32 })
    const racks = fcRacks(many)
    expect(many.islPortsPerFabric).toBeGreaterThan(0)
    expect(up(racks, 'server', 'fc')).toBe(many.hostPortsPerFabric * 2)
    expect(up(racks, 'fc-switch-b', 'fc')).toBe(many.hostPortsPerFabric + many.storagePortsPerFabric + 2 * many.islPortsPerFabric)
    expect(all(racks).every((c) => c.kind === 'fc')).toBe(true)
    // No switch shows fewer ports used than the cables drawn on it
    for (const d of racks.flatMap((r) => r.devices).filter((d) => d.role === 'fc-switch')) {
      expect(d.usedPorts).toBeGreaterThanOrEqual(all(racks).filter((c) => c.from === d).length)
    }
  })

  it('HPC: compute links leave the nodes and arrive at the fabric leafs', () => {
    const bom = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const racks = hpcRacks(bom)
    const links = (tier: string) => bom.compute?.toOrder.cabling.find((t) => t.tier === tier)?.links ?? 0
    expect(up(racks, 'server', 'fabric')).toBe(links('node-leaf'))
    expect(up(racks, 'leaf', 'fabric')).toBe(links('node-leaf') + links('leaf-upper'))
    expect(up(racks, 'spine', 'fabric')).toBe(links('leaf-upper'))
  })
})
