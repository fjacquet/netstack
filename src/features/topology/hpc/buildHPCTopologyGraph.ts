import type { Node, Edge } from '@xyflow/react'
import type { HPCBOM, FabricBOM, FabricCounts } from '@/domain/schemas/hpc-bom'
import { coreSwitch, dragonflyGroup, leafsPerGroup, podSpine, railCore, railLabel, railLeaf, suLabel } from '@/domain/engine/hpc/rail-groups'
import type { FabricRole } from '@/domain/schemas/hpc-input'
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

/** The one place the group-carrying node id format lives: built here, read back by groupIdOf. */
const groupNodeId = (tier: Tier, group: number, suffix: string | number) => `${tier}-g${group}-${suffix}`
const groupIdOf = (id: string): string | undefined => /-g(\d+)-/.exec(id)?.[1]

type Entry = { status: SwitchStatus; count: number; id?: string; label?: string }

/** Entries of a tier of `per`-sized groups: one per switch when small, else one per group and status. */
function groupedEntries(
  fabric: FabricBOM, tier: Tier, per: number, groupLabel: (g: number) => string, individualLabel?: (i: number) => string,
): Entry[] {
  const total = fabric.target[tier]
  const statusOf = (i: number) => switchStatus(i, fabric.existing[tier], fabric.toOrder[tier])
  if (total <= MAX_INDIVIDUAL) {
    return range(total).map((i) => ({ status: statusOf(i), count: 1, ...(individualLabel ? { label: individualLabel(i) } : {}) }))
  }
  return range(total / per).flatMap((g) =>
    STATUSES.map((status) => ({
      status,
      count: range(per).filter((j) => statusOf(g * per + j) === status).length,
      id: groupNodeId(tier, g + 1, status),
      label: groupLabel(g + 1),
    })).filter((e) => e.count > 0),
  )
}

/** Rail fabric entries: leafs by SU group, and for 3 levels pod spines per pod and core per group. */
function railEntries(fabric: FabricBOM, rail: NonNullable<FabricBOM['rail']>, tier: Tier): Entry[] {
  if (tier === 'leafs') {
    return groupedEntries(fabric, tier, leafsPerGroup(rail), (g) => suLabel(rail, g), (i) => {
      const l = railLeaf(rail, i)
      return `${suLabel(rail, l.group)} · ${railLabel(rail, l)}`
    })
  }
  return tier === 'aggregations'
    ? groupedEntries(fabric, tier, rail.spinesPerPod, (g) => `Pod ${g}`, (i) => {
      const s = podSpine(rail, i)
      return `Pod ${s.pod} · S${s.slot}`
    })
    : groupedEntries(fabric, tier, rail.corePerGroup, (g) => `Group ${g}`, (i) => {
      const c = coreSwitch(rail, i)
      return `Core G${c.group}.${c.part}`
    })
}

/** Dragonfly+ entries: leafs and spines by group; individual ids carry the group for edge routing. */
function dragonflyEntries(fabric: FabricBOM, df: NonNullable<FabricBOM['dragonfly']>, tier: Tier): Entry[] {
  const per = tier === 'leafs' ? df.leafsPerGroup : df.spinesPerGroup
  const letter = tier === 'leafs' ? 'L' : 'S'
  return groupedEntries(fabric, tier, per, (g) => `Group ${g}`, (i) => {
    const s = dragonflyGroup(i, per)
    return `Group ${s.group} · ${letter}${s.slot}`
  }).map((e, i) => (e.id ? e : { ...e, id: groupNodeId(tier, dragonflyGroup(i, per).group, i) }))
}

function tierNodes(fabric: FabricBOM, tier: Tier, row: number): Node<SwitchNodeData>[] {
  // Aggregation tier uses spineModel, matching the engine's aggSpineTier
  const model = tier === 'leafs' ? fabric.leafModel : fabric.spineModel
  const rail = tier === 'leafs' ? fabric.rail : railCore(fabric)
  const entries: Entry[] = fabric.dragonfly
    ? dragonflyEntries(fabric, fabric.dragonfly, tier)
    : rail ? railEntries(fabric, rail, tier) : tierEntries(fabric, tier)
  const aggregated = fabric.target[tier] > MAX_INDIVIDUAL
  // Rail 3 levels: aggregations are the pod spines, spines the core
  const role = rail ? ({ spines: 'core', aggregations: 'spine', leafs: 'leaf' } as const)[tier] : TIER_ROLE[tier]
  return entries.map((e, i) => ({
    id: e.id ?? (aggregated ? `${tier}-${e.status}` : `${tier}-${i}`),
    type: 'switchNode' as const,
    position: { x: (i - (entries.length - 1) / 2) * COL_WIDTH, y: row * ROW_HEIGHT },
    data: {
      model,
      role,
      // Port usage is not shown for HPC nodes (status set), so no values are fabricated
      usedPorts: 0,
      totalPorts: 0,
      status: e.status,
      count: e.count,
      ...(e.label ? { label: e.label } : {}),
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

const groupOf = (n: Node<SwitchNodeData>): string | undefined => groupIdOf(n.id)

const edgeBetween = (l: Node<SwitchNodeData>, u: Node<SwitchNodeData>): Edge => meshEdges([l], [u])[0]

/** Dragonfly+: leaf to spine inside a group only; spine groups are meshed pairwise by global links. */
function dragonflyEdges(leafs: Node<SwitchNodeData>[], spines: Node<SwitchNodeData>[]): Edge[] {
  return [
    ...leafs.flatMap((l) => spines.filter((s) => groupOf(s) === groupOf(l)).map((s) => edgeBetween(l, s))),
    ...spines.flatMap((a, i) => spines.slice(i + 1).filter((b) => groupOf(b) !== groupOf(a)).map((b) => edgeBetween(a, b))),
  ]
}

/** Per-plane view: planes are identical, so one is drawn with every count divided by `planes`. */
const divide = (c: FabricCounts, planes: number): FabricCounts => ({
  ...c,
  leafs: c.leafs / planes,
  aggregations: c.aggregations / planes,
  spines: c.spines / planes,
  ufmAppliances: c.ufmAppliances / planes,
})
const onePlane = (f: FabricBOM): FabricBOM => ({
  ...f,
  target: divide(f.target, f.planes),
  existing: divide(f.existing, f.planes),
  toOrder: divide(f.toOrder, f.planes),
})

/**
 * Pure function: HPCBOM + fabric role -> { nodes, edges }.
 * One row per tier (spine on top); returns an empty graph when the fabric is absent.
 */
export function buildHPCTopologyGraph(bom: HPCBOM, fabric: FabricRole): TopologyGraphResult {
  if (!bom[fabric]) return { nodes: [], edges: [] }
  const f = onePlane(bom[fabric])
  const tiers = (['spines', 'aggregations', 'leafs'] as const).filter(
    (t) => (f.target as FabricCounts)[t] > 0,
  )
  const rows = tiers.map((t, row) => tierNodes(f, t, row))
  if (f.dragonfly) return { nodes: rows.flat(), edges: dragonflyEdges(rows[1], rows[0]) }
  return {
    nodes: rows.flat(),
    edges: rows.slice(1).flatMap((lower, i) => meshEdges(lower, rows[i])),
  }
}
