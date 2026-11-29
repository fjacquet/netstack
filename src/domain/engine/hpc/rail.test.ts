import { describe, expect, it } from 'vitest';
import { railGroups, railLeafsPerPlane, railUsedDown } from './rail';

describe('railGroups', () => {
  it.each([
    [32, undefined, 32, { k: 1, m: 1 }],
    [144, undefined, 72, { k: 1, m: 2 }],
    [18, 2, 64, { k: 2, m: 1 }],
    [18, undefined, 64, { k: 3, m: 1 }],
  ])('suNodes %i, susPerRailLeaf %s, down %i', (su, per, down, expected) => {
    expect(railGroups(su, per, down)).toEqual(expected);
  });
});

describe('railLeafsPerPlane', () => {
  it('buys leafs for every started SU', () => expect(railLeafsPerPlane(40, { suNodes: 32 }, 8, 32)).toBe(16));
  it('is 0 for no nodes', () => expect(railLeafsPerPlane(0, { suNodes: 32 }, 8, 32)).toBe(0));
  it('groups SUs per rail leaf (3 SUs make 2 groups)', () =>
    expect(railLeafsPerPlane(54, { suNodes: 18, susPerRailLeaf: 2 }, 4, 64)).toBe(8));
});

describe('railUsedDown', () => {
  it.each([
    [{ suNodes: 32 }, 32, 32],
    [{ suNodes: 144 }, 72, 72],
    [{ suNodes: 18, susPerRailLeaf: 2 }, 64, 36],
  ])('%j with down %i uses %i', (rail, down, expected) => expect(railUsedDown(rail, down)).toBe(expected));
});
