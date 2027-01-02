import { describe, it, expect } from 'vitest';
import { packRacks, switchU } from './rack-packing';

const heights = (racks: { uHeight: number }[][]) => racks.map((r) => r.map((d) => d.uHeight));
const devices = (...hs: number[]) => hs.map((uHeight) => ({ uHeight }));

describe('packRacks', () => {
  it('fills a rack before starting the next', () => {
    expect(heights(packRacks(devices(14, 14, 14, 14), 42))).toEqual([[14, 14, 14], [14]]);
  });

  it('never splits a device across two racks', () => {
    expect(heights(packRacks(devices(2, 14, 14), 24))).toEqual([[2, 14], [14]]);
  });

  it('returns no rack for no device', () => {
    expect(packRacks([], 42)).toEqual([]);
  });
});

describe('switchU', () => {
  it('reads the catalog height and defaults to 1U', () => {
    expect(switchU('Z9264F-ON')).toBe(2);
    expect(switchU('S5248F-ON')).toBe(1);
  });
});
