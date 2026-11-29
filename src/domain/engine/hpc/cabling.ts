/**
 * Cabling, optics and reach accounting for HPC fabrics (spec §5.3).
 *
 * cagesUsed(links, switches, portsPerCage): cages occupied when links spread evenly
 * nodeLeafCounts(args) / switchTierCounts(args): TierCounts for one cabling tier
 * reachExceeded(medium, lane, distanceM): max reach when exceeded, else null
 */

import { HPC_REACH_M } from '../../catalog/hpc';
import type { CableMedium, LaneGbps } from '../../catalog/hpc-types';

export const CABLING_TIERS = ['node-leaf', 'leaf-upper', 'aggregation-spine', 'global'] as const;
export type CablingTier = (typeof CABLING_TIERS)[number];

export type TierCounts = {
  links: number;
  cables: number;
  switchTransceivers: number;
  nicTransceivers: number;
};

/**
 * Per-medium rules. Optics carry pluggable transceivers, one cable per link.
 * Copper (DAC / active) fans one cable out of a twin-port cage (sourced, MCA4J80).
 * AOC has no sourced fan-out SKU, so it is one cable per link.
 */
const MEDIUM_RULES: Record<CableMedium, { transceivers: boolean; cablePerCage: boolean }> = {
  optics: { transceivers: true, cablePerCage: false },
  aoc: { transceivers: false, cablePerCage: false },
  dac: { transceivers: false, cablePerCage: true },
  'active-copper': { transceivers: false, cablePerCage: true },
};

/** Cages occupied when `links` spread evenly over `switches` (0 without switches). */
export function cagesUsed(links: number, switches: number, portsPerCage: number): number {
  if (switches <= 0) return 0;
  const base = Math.floor(links / switches);
  const extra = links % switches;
  const cages = (n: number) => Math.ceil(n / portsPerCage);
  return extra * cages(base + 1) + (switches - extra) * cages(base);
}

function tierCounts(
  medium: CableMedium,
  links: number,
  lowerCages: number,
  upperCages: number,
  nicCages: number,
  /** Copper cables are capped by this many cages when the upper end is a NIC (node-leaf tier). */
  upperCableCages = upperCages,
): TierCounts {
  const rule = MEDIUM_RULES[medium];
  return {
    links,
    // shortcut: assumes every twin cage is cabled to its own counterpart; a fan-out cable joins a twin cage to two single cages
    cables: rule.cablePerCage ? Math.min(lowerCages, upperCableCages || lowerCages) : links,
    switchTransceivers: rule.transceivers ? lowerCages + upperCages : 0,
    nicTransceivers: rule.transceivers ? nicCages : 0,
  };
}

export function nodeLeafCounts(a: {
  medium: CableMedium;
  links: number;
  nicCages: number;
  leafs: number;
  leafPortsPerCage: number;
}): TierCounts {
  return tierCounts(a.medium, a.links, cagesUsed(a.links, a.leafs, a.leafPortsPerCage), 0, a.nicCages, a.nicCages);
}

export function switchTierCounts(a: {
  medium: CableMedium;
  links: number;
  lower: number;
  upper: number;
  lowerPortsPerCage: number;
  upperPortsPerCage: number;
}): TierCounts {
  return tierCounts(
    a.medium,
    a.links,
    cagesUsed(a.links, a.lower, a.lowerPortsPerCage),
    cagesUsed(a.links, a.upper, a.upperPortsPerCage),
    0,
  );
}

/** Max reach (m) when `distanceM` exceeds it, otherwise null. */
export function reachExceeded(medium: CableMedium, lane: LaneGbps, distanceM: number): number | null {
  const max = HPC_REACH_M[lane][medium];
  return distanceM > max ? max : null;
}
