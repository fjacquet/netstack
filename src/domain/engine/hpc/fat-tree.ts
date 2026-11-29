/**
 * Fat-tree design functions for HPC fabrics (ADR-0027).
 *
 * designFatTree(endpoints, params): FatTreeDesign | null
 *
 * Pure arithmetic driven by switch radix and blocking ratio. Every upper-tier
 * count is a divisor of the uplinks per lower switch, so each lower switch has
 * equal links to every upper switch. Returns null above the 3-level capacity.
 */

export interface FatTreeParams {
  leafRadix: number;
  spineRadix: number;
  blockingRatio: number;
  /** Leaf logical ports per cage at the link speed; the down/up split is aligned to it. Default 1. */
  leafPortsPerCage?: number;
}

export interface FatTreeDesign {
  levels: 2 | 3;
  down: number;
  up: number;
  leafs: number;
  aggregations: number;
  spines: number;
  /** Top-tier count before divisor rounding, for the rounding advisory. */
  spinesBeforeRounding: number;
  /** 0 when 2 levels. */
  leafsPerPod: number;
  maxEndpoints: number;
}

/** Down ports rounded to whole cages so the two tiers never share a twin-port cage. */
export function splitLeafPorts(
  leafRadix: number,
  blockingRatio: number,
  portsPerCage = 1,
): { down: number; up: number } {
  const raw = Math.floor((leafRadix * blockingRatio) / (blockingRatio + 1));
  const down = raw - (raw % portsPerCage);
  return { down, up: leafRadix - down };
}

export function nextDivisorAtLeast(n: number, min: number): number | undefined {
  const start = Math.max(1, min);
  return Array.from({ length: Math.max(0, n - start + 1) }, (_, i) => start + i).find((d) => n % d === 0);
}

/** Uppers needed to terminate every lower uplink, before divisor rounding. */
const minUppers = (lowerCount: number, uplinksPerLower: number, upperRadix: number): number =>
  Math.ceil((lowerCount * uplinksPerLower) / upperRadix);

/** The minimum is applied before rounding so the result always divides the uplinks. */
export function upperTierCount(
  lowerCount: number,
  uplinksPerLower: number,
  upperRadix: number,
  min = 1,
): number | undefined {
  return nextDivisorAtLeast(uplinksPerLower, Math.max(min, minUppers(lowerCount, uplinksPerLower, upperRadix)));
}

export function twoLevelCapacity(p: FatTreeParams): number {
  return p.spineRadix * splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage).down;
}

export function threeLevelCapacity(p: FatTreeParams): number {
  return p.spineRadix * Math.floor(p.spineRadix / 2) * splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage).down;
}

export function designFatTree(endpoints: number, p: FatTreeParams): FatTreeDesign | null {
  const threeCap = threeLevelCapacity(p);
  if (endpoints > threeCap) return null;
  const { down, up } = splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage);
  const leafs = Math.ceil(endpoints / down);
  const twoCap = p.spineRadix * down;

  if (endpoints <= twoCap) {
    const spines = upperTierCount(leafs, up, p.spineRadix, 2);
    if (spines === undefined) return null;
    return {
      levels: 2,
      down,
      up,
      leafs,
      aggregations: 0,
      spines,
      spinesBeforeRounding: Math.max(2, minUppers(leafs, up, p.spineRadix)),
      leafsPerPod: 0,
      maxEndpoints: twoCap,
    };
  }

  // 3 levels: pods of floor(k/2) leafs; one aggregation plane per leaf uplink.
  const leafsPerPod = Math.floor(p.spineRadix / 2);
  const aggUp = p.spineRadix - leafsPerPod;
  const pods = Math.ceil(leafs / leafsPerPod);
  const spinesPerPlane = upperTierCount(pods, aggUp, p.spineRadix);
  if (spinesPerPlane === undefined) return null;
  return {
    levels: 3,
    down,
    up,
    leafs,
    aggregations: pods * up,
    spines: up * spinesPerPlane,
    spinesBeforeRounding: up * Math.max(1, minUppers(pods, aggUp, p.spineRadix)),
    leafsPerPod,
    maxEndpoints: threeCap,
  };
}
