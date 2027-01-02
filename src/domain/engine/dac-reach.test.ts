/** Copper warning: each switch-to-switch link against its own cable length and speed. */
import { describe, it, expect } from 'vitest';
import { calculateBOM } from './sizing';
import { calculateThreeTierBOM } from './three-tier-sizing';
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '../schemas/defaults';
import type { SizingInput } from '../schemas/input';
import type { ThreeTierSizingInput } from '../schemas/three-tier-input';

const racks = (n: number) => Array.from({ length: n }, () => ({ serverCount: 16 }));
const dacOf = (bom: { violations: { code: string }[] }) =>
  bom.violations.filter((v) => v.code === 'DAC_DISTANCE_ADVISORY');
const clos = (n: number, input: Partial<SizingInput> = {}) =>
  dacOf(calculateBOM({ ...DEFAULT_ETH_INPUT, racks: racks(n), ...input }));
const threeTier = (n: number, input: Partial<ThreeTierSizingInput> = {}) =>
  dacOf(calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, racks: racks(n), ...input }));
const warning = (rackCount: number, computedDistanceM: number, dacLimitM: number) =>
  [{ code: 'DAC_DISTANCE_ADVISORY', rackCount, cableType: 'DAC', computedDistanceM, dacLimitM }];

describe('DAC_DISTANCE_ADVISORY', () => {
  it('leaf-spine: uses the longest run, whatever the server speed', () => {
    expect(clos(10, { connectivityType: '100G' })).toEqual(warning(10, 12, 5));
    expect(clos(3)).toEqual(warning(3, 10, 5));
  });

  it('leaf-spine: a 5 m cable at 100G raises nothing', () => {
    expect(clos(1)).toEqual([]);
  });

  it('three-tier: a 400G aggregation uplink has its own, shorter limit', () => {
    expect(threeTier(1, { aggregationModel: 'Z9332F-ON' })).toEqual(warning(1, 5, 2));
  });

  it('three-tier: raises one warning, for the link furthest over its limit', () => {
    expect(threeTier(10)).toEqual(warning(10, 12, 5));
  });

  it('the patch panel advisory quotes the leaf-spine link limit', () => {
    const { advisories } = calculateBOM({ ...DEFAULT_ETH_INPUT, racksAdjacent: false });
    expect(advisories[0].dacLimitM).toBe(5);
  });
});
