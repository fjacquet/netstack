import { describe, expect, it } from 'vitest'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { applyRailPreset } from '@/domain/catalog/hpc-rail-presets'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import type { SwitchNodeData } from '../types'
import { buildHPCTopologyGraph, switchStatus } from './buildHPCTopologyGraph'

const data = (n: { data: unknown }) => n.data as SwitchNodeData

describe('switchStatus', () => {
  it('classifies by index against existing and to-order counts', () => {
    expect(switchStatus(0, 1, 2)).toBe('existing')
    expect(switchStatus(2, 1, 2)).toBe('this-phase')
    expect(switchStatus(3, 1, 2)).toBe('future')
  })
})

describe('buildHPCTopologyGraph', () => {
  const bom = calculateHPCBOM(DEFAULT_HPC_INPUT)
  const { nodes, edges } = buildHPCTopologyGraph(bom, 'compute')

  it('draws 16 individual spines and aggregates the 32 leafs by status', () => {
    expect(nodes.filter((n) => data(n).role === 'spine')).toHaveLength(16)
    const leafs = nodes.filter((n) => data(n).role === 'leaf')
    expect(leafs.map((n) => [data(n).status, data(n).count])).toEqual([
      ['this-phase', 8],
      ['future', 24],
    ])
  })

  it('draws one plane of a 2-plane fabric (counts divided by planes)', () => {
    const two = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      compute: { ...DEFAULT_HPC_INPUT.compute, nicModel: 'CX8-C8180', planes: 2, nodeLeafMedium: 'optics' },
    })
    expect(two.compute!.planes).toBe(2)
    const g = buildHPCTopologyGraph(two, 'compute')
    const sum = (role: string) =>
      g.nodes.filter((n) => data(n).role === role).reduce((s, n) => s + (data(n).count ?? 0), 0)
    expect(sum('leaf')).toBe(two.compute!.target.leafs / 2)
    expect(sum('spine')).toBe(two.compute!.target.spines / 2)
    expect(sum('leaf')).toBe(32)
    expect(sum('spine')).toBe(16)
  })

  it('has unique node ids and edges that reference existing nodes', () => {
    const ids = nodes.map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(edges.length).toBeGreaterThan(0)
    edges.forEach((e) => {
      expect(ids).toContain(e.source)
      expect(ids).toContain(e.target)
    })
  })

  it('returns an empty graph for a missing fabric', () => {
    expect(buildHPCTopologyGraph(bom, 'storage')).toEqual({ nodes: [], edges: [] })
  })

  it('status counts sum to the target of every drawn tier', () => {
    const total = (role: string) =>
      nodes.filter((n) => data(n).role === role).reduce((a, n) => a + (data(n).count ?? 0), 0)
    expect(total('spine')).toBe(bom.compute!.target.spines)
    expect(total('leaf')).toBe(bom.compute!.target.leafs)
  })

  it('draws a full mesh when both tiers are individual', () => {
    const small = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 256, quoteNodes: 256 })
    const g = buildHPCTopologyGraph(small, 'compute')
    const { leafs, spines } = small.compute!.target
    expect(leafs).toBeLessThanOrEqual(16)
    expect(spines).toBeLessThanOrEqual(16)
    expect(g.nodes).toHaveLength(leafs + spines)
    expect(g.edges).toHaveLength(leafs * spines)
  })

  it('links leaf to aggregation to spine in a 3-level fabric, never leaf to spine', () => {
    const big = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4000, quoteNodes: 1000 })
    expect(big.compute?.levels).toBe(3)
    const g = buildHPCTopologyGraph(big, 'compute')
    const roleOf = (id: string) => data(g.nodes.find((n) => n.id === id)!).role
    const pairs = new Set(g.edges.map((e) => `${roleOf(e.source)}>${roleOf(e.target)}`))
    expect(pairs).toEqual(new Set(['leaf>aggregation', 'aggregation>spine']))
    expect(new Set(g.nodes.map((n) => data(n).role))).toEqual(new Set(['leaf', 'aggregation', 'spine']))
  })
})

describe('buildHPCTopologyGraph rail core', () => {
  const { nodes } = buildHPCTopologyGraph(
    calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 512, quoteNodes: 512,
      compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
    }),
    'compute',
  )
  const tier = (role: string) => nodes.filter((n) => data(n).role === role)
  const small = buildHPCTopologyGraph(
    calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 18, quoteNodes: 18,
      compute: { ...applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-gb200'), nicsPerNode: 2 },
    }),
    'compute',
  ).nodes
  const summary = (role: string) => [...new Set(tier(role).map((n) => `${data(n).label}:${data(n).count}`))]

  it('aggregates the pod spines per pod and the core per group', () => {
    expect(tier('spine').map((n) => data(n).label)).toEqual(['Pod 1', 'Pod 2', 'Pod 3', 'Pod 4'])
    expect(summary('spine')).toEqual(['Pod 1:32', 'Pod 2:32', 'Pod 3:32', 'Pod 4:32'])
    expect(tier('core')).toHaveLength(32)
    expect(data(tier('core')[0]).label).toBe('Group 1')
    expect(data(tier('core')[31]).label).toBe('Group 32')
    expect(data(tier('core')[0]).count).toBe(2)
    expect(tier('aggregation')).toHaveLength(0)
  })

  it('labels each pod spine and core switch when 16 or fewer', () => {
    const labels = (role: string) => small.filter((n) => data(n).role === role).map((n) => data(n).label)
    expect(labels('spine')).toHaveLength(12)
    expect(labels('spine').every((l) => /^Pod \d+ · S\d+$/.test(l ?? ''))).toBe(true)
    expect(labels('core').every((l) => /^Core G\d+\.\d+$/.test(l ?? ''))).toBe(true)
  })

  it('draws three rows', () => {
    expect(new Set(nodes.map((n) => n.position.y)).size).toBe(3)
  })
})

describe('buildHPCTopologyGraph rail-optimized', () => {
  const rail = (nodes: number) =>
    buildHPCTopologyGraph(
      calculateHPCBOM({
        ...DEFAULT_HPC_INPUT,
        targetNodes: nodes,
        quoteNodes: nodes,
        compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
      }),
      'compute',
    ).nodes.filter((n) => data(n).role === 'leaf')

  it('labels each leaf by SU and rail when 16 leafs or fewer', () => {
    const leafs = rail(64)
    expect(leafs).toHaveLength(16)
    expect(data(leafs[0]).label).toBe('SU 1 · R1')
    expect(data(leafs[15]).label).toBe('SU 2 · R8')
  })

  it('aggregates per SU group above 16 leafs', () => {
    const leafs = rail(128)
    expect(leafs.map((n) => [data(n).label, data(n).count])).toEqual([
      ['SU 1', 8], ['SU 2', 8], ['SU 3', 8], ['SU 4', 8],
    ])
  })
})

describe('buildHPCTopologyGraph Dragonfly+', () => {
  const graph = (nodes: number) =>
    buildHPCTopologyGraph(
      calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: nodes, quoteNodes: nodes, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } }),
      'compute',
    )
  it('two rows of group nodes with global edges between spine groups', () => {
    const { nodes, edges } = graph(4096)
    const leafs = nodes.filter((n) => data(n).role === 'leaf')
    const spines = nodes.filter((n) => data(n).role === 'spine')
    expect(leafs.map((n) => [data(n).label, data(n).count])).toEqual([['Group 1', 32], ['Group 2', 32], ['Group 3', 32], ['Group 4', 32]])
    expect(spines.map((n) => data(n).label)).toEqual(['Group 1', 'Group 2', 'Group 3', 'Group 4'])
    const spineIds = new Set(spines.map((n) => n.id))
    expect(edges.filter((e) => spineIds.has(e.source) && spineIds.has(e.target))).toHaveLength(6)
    expect(edges.filter((e) => !spineIds.has(e.source) || !spineIds.has(e.target))).toHaveLength(4)
  })
  it('single group: no global edge', () => {
    const { nodes, edges } = graph(512)
    expect(nodes.filter((n) => data(n).role === 'spine')).toHaveLength(1)
    expect(edges).toHaveLength(16)
    const spineIds = new Set(nodes.filter((n) => data(n).role === 'spine').map((n) => n.id))
    expect(edges.filter((e) => spineIds.has(e.source) && spineIds.has(e.target))).toHaveLength(0)
  })
})
