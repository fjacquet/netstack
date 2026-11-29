import { describe, expect, it } from 'vitest';
import { designFatTree } from './fat-tree';
import { builtSwitches, diffCounts } from './phases';

const QM = { leafRadix: 64, spineRadix: 64, blockingRatio: 1 };
const target = designFatTree(1024, QM)!;

describe('builtSwitches', () => {
  it('reference fixture day-one: first 256 nodes buy 8 leafs and all 16 spines', () => {
    expect(builtSwitches(256, target, QM, 'day-one')).toEqual({ leafs: 8, aggregations: 0, spines: 16 });
  });
  it('reference fixture pro-rata: first 256 nodes buy 8 leafs and 4 spines', () => {
    expect(builtSwitches(256, target, QM, 'pro-rata')).toEqual({ leafs: 8, aggregations: 0, spines: 4 });
  });
  it('day-one second phase buys no spines', () => {
    const after = builtSwitches(512, target, QM, 'day-one');
    const before = builtSwitches(256, target, QM, 'day-one');
    expect(diffCounts(after, before)).toEqual({ leafs: 8, aggregations: 0, spines: 0 });
  });
  it('zero endpoints builds nothing', () => {
    expect(builtSwitches(0, target, QM, 'day-one')).toEqual({ leafs: 0, aggregations: 0, spines: 0 });
  });
  it('3-level target, pro-rata first pod: 32 leafs, 32 aggregations, 32 spines', () => {
    const t3 = designFatTree(4096, QM)!;
    expect(builtSwitches(1024, t3, QM, 'pro-rata')).toEqual({ leafs: 32, aggregations: 32, spines: 32 });
  });
});
