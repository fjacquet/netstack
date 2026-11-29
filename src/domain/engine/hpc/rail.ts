/**
 * Rail-optimized leaf arithmetic for HPC compute fabrics (ADR-0030).
 *
 * railGroups(suNodes, susPerRailLeaf, down): { k, m }
 * railLeafsPerPlane(nodes, rail, railsPerPlane, down): leafs of one plane
 * railUsedDown(rail, down): down ports a rail leaf really uses (uplinks follow it)
 *
 * Each rail (NIC index) has its own leaf set. One leaf group serves k scalable
 * units (SUs) with m leafs per rail; leafs per plane = rails x m x ceil(startedSUs / k).
 */

import { type FatTreeDesign, type FatTreeParams, splitLeafPorts, upperTierCount } from './fat-tree';
import type { SpinePolicy, SwitchCounts } from './phases';

export interface RailParams {
  suNodes: number;
  susPerRailLeaf?: number;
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

/** Rail leafs (and spines under the spine policy) built once `nodes` are installed, for one plane. */
export function railBuilt(
  nodes: number,
  rail: RailParams,
  railsPerPlane: number,
  target: FatTreeDesign,
  p: FatTreeParams,
  policy: SpinePolicy,
): SwitchCounts {
  const leafs = railLeafsPerPlane(nodes, rail, railsPerPlane, target.down);
  if (leafs === 0) return { leafs, aggregations: 0, spines: 0 };
  const proRata = upperTierCount(leafs, target.up, p.spineRadix, 2) ?? target.spines;
  return { leafs, aggregations: 0, spines: policy === 'day-one' ? target.spines : proRata };
}

/** Always 2 levels: above spineRadix leafs per plane the design needs a core tier. */
export function railTargetDesign(
  nodes: number,
  rail: RailParams,
  railsPerPlane: number,
  p: FatTreeParams,
): FatTreeDesign | { leafs: number; maxLeafs: number } {
  const { down: cageDown } = splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage);
  const down = railUsedDown(rail, cageDown);
  const up = Math.ceil(down / p.blockingRatio);
  const leafs = railLeafsPerPlane(nodes, rail, railsPerPlane, cageDown);
  const spines = upperTierCount(leafs, up, p.spineRadix, 2);
  // undefined cannot occur within leafs <= spineRadix when up divides the ports; reported as the limit anyway
  if (leafs > p.spineRadix || spines === undefined) return { leafs, maxLeafs: p.spineRadix };
  return {
    levels: 2, down, up, leafs, aggregations: 0, spines,
    spinesBeforeRounding: Math.max(2, Math.ceil((leafs * up) / p.spineRadix)),
    leafsPerPod: 0, maxEndpoints: p.spineRadix * down,
  };
}
