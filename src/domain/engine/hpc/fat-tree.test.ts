import { describe, it, expect } from 'vitest';
import {
  designFatTree,
  nextDivisorAtLeast,
  splitLeafPorts,
  threeLevelCapacity,
  twoLevelCapacity,
} from './fat-tree';

const QM = { leafRadix: 64, spineRadix: 64, blockingRatio: 1 };

describe('fat-tree', () => {
  it('splits 64 ports 32/32 at 1:1 and 42/22 at 2:1', () => {
    expect(splitLeafPorts(64, 1)).toEqual({ down: 32, up: 32 });
    expect(splitLeafPorts(64, 2)).toEqual({ down: 42, up: 22 });
  });
  it('aligns the split to cages: QM9700 (2 ports/cage) at 4:1 gives 50 down, 14 up = 25 + 7 cages', () => {
    expect(splitLeafPorts(64, 4, 2)).toEqual({ down: 50, up: 14 });
    expect(splitLeafPorts(64, 1, 2)).toEqual({ down: 32, up: 32 });
    expect(splitLeafPorts(64, 2, 2)).toEqual({ down: 42, up: 22 });
    expect(designFatTree(100, { ...QM, blockingRatio: 4, leafPortsPerCage: 2 })).toMatchObject({ down: 50, up: 14 });
  });
  it('nextDivisorAtLeast', () => {
    expect(nextDivisorAtLeast(32, 3)).toBe(4);
    expect(nextDivisorAtLeast(22, 9)).toBe(11);
    expect(nextDivisorAtLeast(32, 33)).toBeUndefined();
  });
  it('reference fixture: 1024 nodes on QM9700 is 2 levels, 32 leafs, 16 spines', () => {
    expect(designFatTree(1024, QM)).toMatchObject({ levels: 2, leafs: 32, spines: 16, aggregations: 0 });
  });
  it('rounds spines up to a divisor of the uplinks (5 leafs -> 4, not 3)', () => {
    expect(designFatTree(5 * 32, QM)?.spines).toBe(4);
  });
  it('never fewer than 2 spines', () => {
    expect(designFatTree(10, QM)?.spines).toBe(2);
  });
  it('minimum applied before rounding: Z9432F 400G at 2:1 (up = 11) gives 11 spines, never 2', () => {
    const z = { leafRadix: 32, spineRadix: 32, blockingRatio: 2 };
    expect(designFatTree(21, z)).toMatchObject({ up: 11, spines: 11, spinesBeforeRounding: 2 });
  });
  it('2048 endpoints stays 2 levels, 2049 goes to 3', () => {
    expect(designFatTree(2048, QM)?.levels).toBe(2);
    expect(designFatTree(2049, QM)?.levels).toBe(3);
  });
  it('4096 endpoints on QM9700: 3 levels, 128 leafs, 128 aggregations, 64 spines', () => {
    expect(designFatTree(4096, QM)).toMatchObject({
      levels: 3,
      leafs: 128,
      aggregations: 128,
      spines: 64,
      leafsPerPod: 32,
    });
  });
  it('2:1 blocking, 1024 endpoints: 25 leafs, 11 spines', () => {
    expect(designFatTree(1024, { ...QM, blockingRatio: 2 })).toMatchObject({ leafs: 25, spines: 11 });
  });
  it('capacities: k^2/2 and k^3/4 non-blocking; Q3400 2-level = 10368', () => {
    expect(twoLevelCapacity(QM)).toBe(2048);
    expect(threeLevelCapacity(QM)).toBe(65536);
    expect(twoLevelCapacity({ leafRadix: 144, spineRadix: 144, blockingRatio: 1 })).toBe(10368);
  });
  it('returns null above 3-level capacity', () => {
    expect(designFatTree(65537, QM)).toBeNull();
  });
  it('0 endpoints: degenerate design with 0 leafs and the 2-spine minimum', () => {
    expect(designFatTree(0, QM)).toMatchObject({ levels: 2, leafs: 0, spines: 2 });
  });
});
