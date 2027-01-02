/** Switches the customer already owns: out of every order, still in the drawings. */
import { describe, it, expect } from 'vitest'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { coresToOrder, spinesToOrder } from '@/domain/engine/to-order'
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import { buildNetworkRackDevices } from '@/features/rack-elevation/utils/buildRackDevices'
import { buildThreeTierNetworkRackDevices } from '@/features/rack-elevation/utils/buildThreeTierRackDevices'
import { buildThreeTierTopologyGraph } from '@/features/topology/utils/buildThreeTierTopologyGraph'
import { buildTopologyGraph } from '@/features/topology/utils/buildTopologyGraph'
import { buildCsvRows } from './exportCsv'
import { buildThreeTierCsvRows } from './exportThreeTierCsv'
import { ethernetSourceRows, threeTierSourceRows } from './sources'

const clos = calculateBOM({ ...DEFAULT_ETH_INPUT, existingSpinesDeployed: true })
const tt = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, existingCoreDeployed: true })

describe('owned spines and core', () => {
  it('are sized but not ordered', () => {
    expect([clos.spineSwitches, spinesToOrder(clos)]).toEqual([2, 0])
    expect([tt.coreSwitches, coresToOrder(tt)]).toEqual([2, 0])
    expect(spinesToOrder(calculateBOM(DEFAULT_ETH_INPUT))).toBe(2)
    expect(coresToOrder(calculateThreeTierBOM(DEFAULT_THREE_TIER_INPUT))).toBe(2)
  })

  it('have quantity 0 in the CSV and no source row', () => {
    expect(buildCsvRows(clos).find((r) => r.includes(',Spine,'))).toMatch(/,Spine,0,/)
    expect(buildThreeTierCsvRows(tt).find((r) => r.includes(',Core,'))).toMatch(/,Core,0,/)
    expect(ethernetSourceRows(clos).some((r) => r.role === 'Spine')).toBe(false)
    expect(threeTierSourceRows(tt).some((r) => r.role === 'Core')).toBe(false)
  })

  it('stay in the topology, marked as existing', () => {
    const statuses = (graph: { nodes: { data: object }[] }, role: string) =>
      graph.nodes.map((n) => n.data as { role?: string; status?: string }).filter((d) => d.role === role).map((d) => d.status)
    expect(statuses(buildTopologyGraph(clos), 'spine')).toEqual(['existing', 'existing'])
    expect(statuses(buildThreeTierTopologyGraph(tt), 'core')).toEqual(['existing', 'existing'])
    expect(statuses(buildTopologyGraph(calculateBOM(DEFAULT_ETH_INPUT)), 'spine')).toEqual([undefined, undefined])
  })

  it('stay in the network rack, marked as existing', () => {
    expect(buildNetworkRackDevices(clos).flat().map((d) => d.label)).toEqual(['Spine 1 (existing)', 'Spine 2 (existing)'])
    expect(buildThreeTierNetworkRackDevices(tt).flat().map((d) => d.label)).toContain('Core 1 (existing)')
  })
})
