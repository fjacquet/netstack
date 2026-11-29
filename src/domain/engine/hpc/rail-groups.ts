/**
 * Rail-optimized SU groups (ADR-0030): which leaf sits in which SU group and rail.
 * Pure layout helpers shared by the topology and rack views; counts are per plane.
 */
import type { FabricBOM } from '@/domain/schemas/hpc-bom'

type Rail = NonNullable<FabricBOM['rail']>

export type RailLeaf = {
  /** 0-based index among the plane's leafs (existing first, then to order, then future) */
  index: number
  /** 1-based SU group */
  group: number
  /** 1-based rail within the plane */
  rail: number
  /** 1-based leaf within the rail of the group; 1 unless leafsPerRailPerGroup > 1 */
  part: number
}

export const leafsPerGroup = (r: Rail): number => r.railsPerPlane * r.leafsPerRailPerGroup

/** `SU a–b`, or `SU a` for a single SU; the last group is capped at targetSUs. */
export function suLabel(r: Rail, group: number): string {
  const a = (group - 1) * r.susPerGroup + 1
  const b = Math.min(group * r.susPerGroup, r.targetSUs)
  return a === b ? `SU ${a}` : `SU ${a}–${b}`
}

/** `R{r}`, or `R{r}.{j}` when a rail has several leafs per group. */
export const railLabel = (r: Rail, leaf: RailLeaf): string =>
  r.leafsPerRailPerGroup > 1 ? `R${leaf.rail}.${leaf.part}` : `R${leaf.rail}`

/** Leaf at a plane index: groups fill rails first, then parts within a rail. */
export function railLeaf(r: Rail, index: number): RailLeaf {
  const within = index % leafsPerGroup(r)
  return {
    index,
    group: Math.floor(index / leafsPerGroup(r)) + 1,
    rail: Math.floor(within / r.leafsPerRailPerGroup) + 1,
    part: (within % r.leafsPerRailPerGroup) + 1,
  }
}

/** Dragonfly+ switch at a plane index within a tier of `perGroup` switches per group: 1-based group and slot. */
export const dragonflyGroup = (index: number, perGroup: number): { group: number; slot: number } => ({
  group: Math.floor(index / perGroup) + 1,
  slot: (index % perGroup) + 1,
})

/** The rail design of a 3-level fabric (pod spines + core), else null. */
export const railCore = (f: FabricBOM): Rail | null => (f.levels === 3 ? f.rail : null)

/** Pod spine at a plane index: pods fill first, 1-based pod and slot within the pod. */
export const podSpine = (r: Rail, index: number): { pod: number; slot: number } => ({
  pod: Math.floor(index / r.spinesPerPod) + 1,
  slot: (index % r.spinesPerPod) + 1,
})

/** Core switch at a plane index: groups fill first, 1-based group and switch within the group. */
export const coreSwitch = (r: Rail, index: number): { group: number; part: number } => ({
  group: Math.floor(index / r.corePerGroup) + 1,
  part: (index % r.corePerGroup) + 1,
})
