import { describe, expect, it } from 'vitest'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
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
})
