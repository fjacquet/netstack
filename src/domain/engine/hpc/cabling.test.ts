import { describe, expect, it } from 'vitest';
import { cagesUsed, nodeLeafCounts, reachExceeded, switchTierCounts } from './cabling';

describe('HPC cabling', () => {
  it('cagesUsed spreads links evenly with twin-port cages', () => {
    expect(cagesUsed(1024, 32, 2)).toBe(512);
    expect(cagesUsed(256, 16, 2)).toBe(128);
    expect(cagesUsed(5, 2, 2)).toBe(3); // 3 links -> 2 cages, 2 links -> 1 cage
    expect(cagesUsed(10, 0, 2)).toBe(0);
  });
  it('reference fixture optics, node-leaf: 1024 HCAs on 32 QM9700 leafs', () => {
    expect(
      nodeLeafCounts({ medium: 'optics', links: 1024, nicCages: 1024, leafs: 32, leafPortsPerCage: 2 }),
    ).toEqual({ links: 1024, cables: 1024, switchTransceivers: 512, nicTransceivers: 1024 });
  });
  it('ConnectX-8 Ethernet: 2 links per NIC cage, one NIC optic per cage', () => {
    expect(
      nodeLeafCounts({ medium: 'optics', links: 512, nicCages: 256, leafs: 4, leafPortsPerCage: 2 })
        .nicTransceivers,
    ).toBe(256);
  });
  it('reference fixture optics, leaf-spine: 32 leafs x 32 up to 16 spines', () => {
    expect(switchTierCounts({ medium: 'optics', links: 1024, lower: 32, upper: 16, portsPerCage: 2 })).toEqual({
      links: 1024,
      cables: 1024,
      switchTransceivers: 1024,
      nicTransceivers: 0,
    });
  });
  it('copper has no transceivers and one cable per lower cage', () => {
    expect(
      switchTierCounts({ medium: 'active-copper', links: 1024, lower: 32, upper: 16, portsPerCage: 2 }),
    ).toEqual({ links: 1024, cables: 512, switchTransceivers: 0, nicTransceivers: 0 });
  });
  it('AOC counts one cable per link, no transceivers', () => {
    expect(switchTierCounts({ medium: 'aoc', links: 1024, lower: 32, upper: 16, portsPerCage: 2 })).toEqual({
      links: 1024,
      cables: 1024,
      switchTransceivers: 0,
      nicTransceivers: 0,
    });
  });
  it('reach: 1 m passive DAC on XDR is exceeded, 3 m active copper is fine', () => {
    expect(reachExceeded('dac', 200, 1)).toBe(0.7);
    expect(reachExceeded('active-copper', 200, 3)).toBeNull();
  });
});
