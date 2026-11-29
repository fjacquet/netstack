import { describe, expect, it } from 'vitest';
import { dragonflyBuilt, dragonflyGlobalLinks, dragonflyTargetDesign, isDragonflyDesign } from './dragonfly';

const p = { leafRadix: 64, spineRadix: 64, blockingRatio: 1, leafPortsPerCage: 2 };

describe('dragonflyTargetDesign', () => {
  it('default QM9700 shape at 4096 endpoints', () => {
    const d = dragonflyTargetDesign(4096, {}, p);
    expect(d).toMatchObject({
      leafsPerGroup: 32, spinesPerGroup: 32, linksPerLeafSpine: 1, groups: 4, leafs: 128, spines: 128,
      globalPortsPerGroup: 1024, maxGroups: 1025, linksPerGroupPair: 341, aggregations: 0, levels: 2, down: 32, up: 32,
    });
    if (!isDragonflyDesign(d)) throw new Error('expected a design');
    expect(dragonflyGlobalLinks(4, d)).toBe(2046);
    expect(Object.is(dragonflyGlobalLinks(0, d), 0)).toBe(true);
  });
  it('a shape leaving no global port allows one group only', () => {
    expect(dragonflyTargetDesign(4096, { leafsPerGroup: 64 }, p)).toEqual({ groups: 2, maxGroups: 1 });
    expect(dragonflyTargetDesign(1024, { leafsPerGroup: 64 }, p)).toMatchObject({ groups: 1, linksPerGroupPair: 0 });
    // spine down ports over radix (63 leafs x 2 links > 64): impossible even as one group
    expect(dragonflyTargetDesign(1024, { leafsPerGroup: 63, spinesPerGroup: 16 }, p)).toEqual({ groups: 1, maxGroups: 0 });
  });
  it('single group has no pair links', () => {
    expect(dragonflyTargetDesign(1024, {}, p)).toMatchObject({ groups: 1, linksPerGroupPair: 0 });
  });
});

describe('dragonflyBuilt', () => {
  const d = dragonflyTargetDesign(4096, {}, p);
  if (!('levels' in d)) throw new Error('expected a design');
  it('pro-rata buys spines per started group', () => {
    expect(dragonflyBuilt(1024, d, p, 'pro-rata')).toEqual({ leafs: 32, aggregations: 0, spines: 32, groups: 1 });
    expect(dragonflyBuilt(4096, d, p, 'pro-rata')).toMatchObject({ leafs: 128, spines: 128, groups: 4 });
  });
  it('day-one buys every spine', () => {
    expect(dragonflyBuilt(1024, d, p, 'day-one').spines).toBe(128);
  });
  it('nothing built at 0', () => {
    expect(dragonflyBuilt(0, d, p, 'day-one')).toEqual({ leafs: 0, aggregations: 0, spines: 0, groups: 0 });
  });
});
