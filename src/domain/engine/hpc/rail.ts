/**
 * Rail-optimized leaf arithmetic for HPC compute fabrics (ADR-0030).
 *
 * railGroups(suNodes, susPerRailLeaf, down): { k, m }
 * railLeafsPerPlane(nodes, rail, railsPerPlane, down): leafs of one plane
 * railUsedDown(rail, down): down ports a rail leaf really uses (uplinks follow it)
 * railBuilt / railTargetDesign: switch counts at a node count, and the target design (2 or 3 levels, ADR-0031)
 *
 * Each rail (NIC index) has its own leaf set. One leaf group serves k scalable
 * units (SUs) with m leafs per rail; leafs per plane = rails x m x ceil(startedSUs / k).
 */

import { type FatTreeDesign, type FatTreeParams, splitLeafPorts, upperTierCount } from './fat-tree';
import type { SpinePolicy, SwitchCounts } from './phases';

export interface RailParams {
  suNodes: number;
  susPerRailLeaf?: number;
  /** Leafs per pod and rail group; absent = pods mix the rails and hold floor(radix / 2) leafs */
  podLeafs?: number;
}

/** k SUs share one rail leaf when an SU fits its down ports; otherwise one SU spans m leafs per rail. */
export function railGroups(suNodes: number, susPerRailLeaf: number | undefined, down: number): { k: number; m: number } {
  return suNodes <= down
    ? { k: Math.min(Math.floor(down / suNodes), susPerRailLeaf ?? Infinity), m: 1 }
    : { k: 1, m: Math.ceil(suNodes / down) };
}

/** Down ports one rail leaf actually wires: its SUs fill it only partly when k SUs do not reach `down`. */
export function railUsedDown(rail: RailParams, down: number): number {
  const { k, m } = railGroups(rail.suNodes, rail.susPerRailLeaf, down);
  return m === 1 ? Math.min(down, k * rail.suNodes) : Math.ceil(rail.suNodes / m);
}

export function railLeafsPerPlane(nodes: number, rail: RailParams, railsPerPlane: number, down: number): number {
  if (nodes <= 0) return 0;
  const { k, m } = railGroups(rail.suNodes, rail.susPerRailLeaf, down);
  return railsPerPlane * m * Math.ceil(Math.ceil(nodes / rail.suNodes) / k);
}

/** Rail design: the fat-tree shape plus the 3-level pod and core figures (0 when 2 levels). */
export interface RailDesign extends FatTreeDesign {
  /** Cage-aligned leaf down ports; k and m come from it, while `down` is the used ports. */
  cageDown: number;
  pods: number;
  spinesPerPod: number;
  /** Uplinks of one pod spine toward the core. */
  spineUp: number;
  corePerGroup: number;
}

/** A preset pod follows one rail group; an automatic pod mixes rails and fills to podLeafs. */
function podsFor(leafs: number, rail: RailParams, railsPerPlane: number, podLeafs: number): number {
  return rail.podLeafs ? railsPerPlane * Math.ceil(leafs / railsPerPlane / podLeafs) : Math.ceil(leafs / podLeafs);
}

const coreFor = (pods: number, spineUp: number, spineRadix: number): number => Math.ceil((pods * spineUp) / spineRadix);

/** Rail leafs, pod spines (aggregations) and core (spines) built once `nodes` are installed, for one plane. */
export function railBuilt(
  nodes: number,
  rail: RailParams,
  railsPerPlane: number,
  target: RailDesign,
  p: FatTreeParams,
  policy: SpinePolicy,
): SwitchCounts {
  const leafs = railLeafsPerPlane(nodes, rail, railsPerPlane, target.cageDown);
  if (leafs === 0) return { leafs, aggregations: 0, spines: 0 };
  if (target.levels === 3) {
    const pods = podsFor(leafs, rail, railsPerPlane, target.leafsPerPod);
    return {
      leafs,
      aggregations: pods * target.spinesPerPod,
      spines: policy === 'day-one' ? target.spines : target.spinesPerPod * coreFor(pods, target.spineUp, p.spineRadix),
    };
  }
  const proRata = upperTierCount(leafs, target.up, p.spineRadix, 2) ?? target.spines;
  return { leafs, aggregations: 0, spines: policy === 'day-one' ? target.spines : proRata };
}

const TWO_LEVEL_EXTRAS = { pods: 0, spinesPerPod: 0, spineUp: 0, corePerGroup: 0 };

/** 2 levels up to spineRadix leafs per plane (unless podLeafs is set); otherwise pods under a core tier. */
export function railTargetDesign(
  nodes: number,
  rail: RailParams,
  railsPerPlane: number,
  p: FatTreeParams,
): RailDesign | { pods: number; maxPods: number } {
  const { down: cageDown } = splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage);
  const down = railUsedDown(rail, cageDown);
  const up = Math.ceil(down / p.blockingRatio);
  const leafs = railLeafsPerPlane(nodes, rail, railsPerPlane, cageDown);
  const limit = (pods: number) => ({ pods, maxPods: p.spineRadix });

  if (!rail.podLeafs && leafs <= p.spineRadix) {
    const spines = upperTierCount(leafs, up, p.spineRadix, 2);
    // undefined cannot occur within leafs <= spineRadix when up divides the ports; reported as the limit anyway
    if (spines === undefined) return limit(1);
    return {
      levels: 2, down, up, leafs, aggregations: 0, spines,
      spinesBeforeRounding: Math.max(2, Math.ceil((leafs * up) / p.spineRadix)),
      leafsPerPod: 0, maxEndpoints: p.spineRadix * down, cageDown, ...TWO_LEVEL_EXTRAS,
    };
  }

  const podLeafs = rail.podLeafs ?? Math.floor(p.spineRadix / 2);
  const pods = podsFor(leafs, rail, railsPerPlane, podLeafs);
  // shortcut: a preset podLeafs > floor(R / 2) leaves no pod spine count and is reported as the pod limit; the UI caps it
  const spinesPerPod = upperTierCount(podLeafs, up, Math.floor(p.spineRadix / 2));
  if (pods > p.spineRadix || spinesPerPod === undefined) return limit(pods);
  const spineUp = (podLeafs * up) / spinesPerPod;
  const corePerGroup = coreFor(pods, spineUp, p.spineRadix);
  return {
    levels: 3, down, up, leafs, aggregations: pods * spinesPerPod, spines: spinesPerPod * corePerGroup,
    spinesBeforeRounding: Math.ceil((pods * spinesPerPod * spineUp) / p.spineRadix),
    leafsPerPod: podLeafs, maxEndpoints: p.spineRadix * podLeafs * down,
    cageDown, pods, spinesPerPod, spineUp, corePerGroup,
  };
}
