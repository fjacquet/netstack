/**
 * Phase counts for HPC fabrics (ADR-0027).
 *
 * builtSwitches(endpoints, target, params, policy): SwitchCounts
 * diffCounts(after, before): field-wise difference
 *
 * Switches present once `endpoints` are installed, on the target fat-tree
 * structure. Phase "to order" = built(after) - built(before).
 */

import { type FatTreeDesign, type FatTreeParams, splitLeafPorts, upperTierCount } from './fat-tree';

export const SPINE_POLICIES = ['day-one', 'pro-rata'] as const;
export type SpinePolicy = (typeof SPINE_POLICIES)[number];

// type alias, not interface: interfaces lack the index signature diffCounts' constraint needs
export type SwitchCounts = {
  leafs: number;
  aggregations: number;
  spines: number;
};

export function builtSwitches(
  endpoints: number,
  target: FatTreeDesign,
  p: FatTreeParams,
  policy: SpinePolicy,
): SwitchCounts {
  if (endpoints <= 0) return { leafs: 0, aggregations: 0, spines: 0 };
  const { down, up } = splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage);
  const leafs = Math.ceil(endpoints / down);
  // Fallback to target.spines if no divisor exists (cannot happen within target capacity).
  const proRata = (count: number | undefined, fallback: number): number => count ?? fallback;

  if (target.levels === 2) {
    const spines =
      policy === 'day-one'
        ? target.spines
        : proRata(upperTierCount(leafs, up, p.spineRadix, 2), target.spines);
    return { leafs, aggregations: 0, spines };
  }

  const pods = Math.ceil(leafs / target.leafsPerPod);
  const aggUp = p.spineRadix - target.leafsPerPod;
  const spines =
    policy === 'day-one'
      ? target.spines
      : up * proRata(upperTierCount(pods, aggUp, p.spineRadix), target.spines / up);
  return { leafs, aggregations: pods * up, spines };
}

export function diffCounts<T extends Record<string, number>>(after: T, before: T): T {
  return Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v - before[k]])) as T;
}
