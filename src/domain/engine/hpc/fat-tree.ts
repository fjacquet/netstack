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

export function splitLeafPorts(leafRadix: number, blockingRatio: number): { down: number; up: number } {
  const down = Math.floor((leafRadix * blockingRatio) / (blockingRatio + 1));
  return { down, up: leafRadix - down };
}

export function nextDivisorAtLeast(n: number, min: number): number | undefined {
  for (let d = Math.max(1, min); d <= n; d++) {
    if (n % d === 0) return d;
  }
  return undefined;
}

/** The minimum is applied before rounding so the result always divides the uplinks. */
export function upperTierCount(
  lowerCount: number,
  uplinksPerLower: number,
  upperRadix: number,
  min = 1,
): number | undefined {
  return nextDivisorAtLeast(uplinksPerLower, Math.max(min, Math.ceil((lowerCount * uplinksPerLower) / upperRadix)));
}

export function twoLevelCapacity(p: FatTreeParams): number {
  return p.spineRadix * splitLeafPorts(p.leafRadix, p.blockingRatio).down;
}

export function threeLevelCapacity(p: FatTreeParams): number {
  return p.spineRadix * Math.floor(p.spineRadix / 2) * splitLeafPorts(p.leafRadix, p.blockingRatio).down;
}

export function designFatTree(endpoints: number, p: FatTreeParams): FatTreeDesign | null {
  if (endpoints > threeLevelCapacity(p)) return null;
  const { down, up } = splitLeafPorts(p.leafRadix, p.blockingRatio);
  const leafs = Math.ceil(endpoints / down);

  if (endpoints <= twoLevelCapacity(p)) {
    const spines = upperTierCount(leafs, up, p.spineRadix, 2);
    if (spines === undefined) return null;
    return {
      levels: 2,
      down,
      up,
      leafs,
      aggregations: 0,
      spines,
      spinesBeforeRounding: Math.max(2, Math.ceil((leafs * up) / p.spineRadix)),
      leafsPerPod: 0,
      maxEndpoints: twoLevelCapacity(p),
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
    spinesBeforeRounding: up * Math.max(1, Math.ceil((pods * aggUp) / p.spineRadix)),
    leafsPerPod,
    maxEndpoints: threeLevelCapacity(p),
  };
}
