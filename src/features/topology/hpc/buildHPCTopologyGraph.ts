import type { Node, Edge } from '@xyflow/react'
import type { HPCBOM, FabricBOM, FabricCounts } from '@/domain/schemas/hpc-bom'
import { HPC_SWITCH_CATALOG, logicalPorts } from '@/domain/catalog/hpc'
import type { SwitchNodeData, SwitchStatus, TopologyGraphResult } from '../types'

const MAX_INDIVIDUAL = 16
const COL_WIDTH = 160
const ROW_HEIGHT = 160

type Tier = 'spines' | 'aggregations' | 'leafs'
const TIER_ROLE = { spines: 'spine', aggregations: 'aggregation', leafs: 'leaf' } as const

/** ADR-0019 convention: already installed, ordered this phase, or planned for a later phase. */
export function switchStatus(index: number, existing: number, toOrder: number): SwitchStatus {
  return index < existing ? 'existing' : index < existing + toOrder ? 'this-phase' : 'future'
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const STATUSES: SwitchStatus[] = ['existing', 'this-phase', 'future']

/** One entry per node to draw: each switch when the tier is small, one per status otherwise. */
function tierEntries(fabric: FabricBOM, tier: Tier): { status: SwitchStatus; count: number }[] {
  const total = fabric.target[tier]
  const statusOf = (i: number) => switchStatus(i, fabric.existing[tier], fabric.toOrder[tier])
  if (total <= MAX_INDIVIDUAL) return range(total).map((i) => ({ status: statusOf(i), count: 1 }))
  return STATUSES.map((status) => ({ status, count: range(total).filter((i) => statusOf(i) === status).length }))
    .filter((e) => e.count > 0)
}

function tierNodes(bom: HPCBOM, fabric: FabricBOM, tier: Tier, row: number): Node<SwitchNodeData>[] {
  const input = bom.input[fabric.fabric]
  const model = tier === 'leafs' ? input?.leafModel : input?.spineModel
  const spec = model ? HPC_SWITCH_CATALOG[model] : undefined
  const totalPorts = spec ? logicalPorts(spec, fabric.speedGbps) : 0
  const entries = tierEntries(fabric, tier)
  const aggregated = fabric.target[tier] > MAX_INDIVIDUAL
  return entries.map((e, i) => ({
    id: aggregated ? `${tier}-${e.status}` : `${tier}-${i}`,
    type: 'switchNode' as const,
    position: { x: (i - (entries.length - 1) / 2) * COL_WIDTH, y: row * ROW_HEIGHT },
    data: {
      model: model ?? '',
      role: TIER_ROLE[tier],
      usedPorts: tier === 'leafs' ? fabric.down + fabric.up : totalPorts,
      totalPorts,
      status: e.status,
      count: e.count,
    },
  }))
}

const isFuture = (n: Node<SwitchNodeData>) => n.data.status === 'future'

/** Full mesh between two adjacent tiers (one edge per aggregate pair when aggregated). */
function meshEdges(lower: Node<SwitchNodeData>[], upper: Node<SwitchNodeData>[]): Edge[] {
  return lower.flatMap((l) =>
    upper.map((u) => ({
      id: `${l.id}>${u.id}`,
      source: l.id,
      target: u.id,
      type: 'default',
      style: {
        stroke: 'hsl(var(--foreground))',
        strokeOpacity: 0.3,
        strokeWidth: 1,
        ...(isFuture(l) || isFuture(u) ? { strokeDasharray: '6 4' } : {}),
      },
    })),
  )
}

/**
 * Pure function: HPCBOM + fabric role -> { nodes, edges }.
 * One row per tier (spine on top); returns an empty graph when the fabric is absent.
 */
export function buildHPCTopologyGraph(bom: HPCBOM, fabric: 'compute' | 'storage'): TopologyGraphResult {
  const f = bom[fabric]
  if (!f) return { nodes: [], edges: [] }
  const tiers = (['spines', 'aggregations', 'leafs'] as const).filter(
    (t) => (f.target as FabricCounts)[t] > 0,
  )
  const rows = tiers.map((t, row) => tierNodes(bom, f, t, row))
  return {
    nodes: rows.flat(),
    edges: rows.slice(1).flatMap((lower, i) => meshEdges(lower, rows[i])),
  }
}
