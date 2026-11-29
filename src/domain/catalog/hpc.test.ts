import { describe, expect, it } from 'vitest';
import {
  HPC_NIC_CATALOG,
  HPC_REACH_M,
  HPC_SWITCH_CATALOG,
  logicalPorts,
  mergeHPCSwitchCatalog,
  switchModelsFor,
} from './hpc';

describe('switchModelsFor', () => {
  it('ethernet lists SN5600 but not QM9700', () => {
    expect(switchModelsFor('ethernet')).toContain('SN5600');
    expect(switchModelsFor('ethernet')).not.toContain('QM9700');
  });
});

describe('HPC catalog', () => {
  it('QM9700 exposes 64 logical NDR ports over 32 twin-port cages', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['QM9700'], 400)).toBe(64);
    expect(HPC_SWITCH_CATALOG['QM9700'].internalSmMaxNodes).toBe(2000);
  });
  it('Q3400-RA exposes 144 XDR ports, no internal SM', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['Q3400-RA'], 800)).toBe(144);
    expect(HPC_SWITCH_CATALOG['Q3400-RA'].internalSmMaxNodes).toBeUndefined();
  });
  it('SN5600 and Z9864F-ON give 64 ports at 800G and 128 at 400G', () => {
    for (const id of ['SN5600', 'Z9864F-ON'] as const) {
      expect(logicalPorts(HPC_SWITCH_CATALOG[id], 800)).toBe(64);
      expect(logicalPorts(HPC_SWITCH_CATALOG[id], 400)).toBe(128);
    }
  });
  it('unsupported speed gives 0 ports', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['QM9700'], 800)).toBe(0);
  });
  it('ConnectX-8 is 1x800G in InfiniBand and 2x400G in Ethernet on one cage', () => {
    const cx8 = HPC_NIC_CATALOG['CX8-C8180'];
    expect(cx8.cages).toBe(1);
    expect(cx8.modes.infiniband).toEqual({ speedGbps: 800, linksPerCage: 1 });
    expect(cx8.modes.ethernet).toEqual({ speedGbps: 400, linksPerCage: 2 });
  });
  it('XDR copper reach: passive 0.7 m, active 3 m', () => {
    expect(HPC_REACH_M[200].dac).toBe(0.7);
    expect(HPC_REACH_M[200]['active-copper']).toBe(3);
  });
  it('JSON override adds a validated HPC switch and rejects a bad one', () => {
    const json = JSON.stringify({ X1: { ...HPC_SWITCH_CATALOG['QM9700'], modelId: 'X1' } });
    expect(mergeHPCSwitchCatalog(json)['X1'].cages).toBe(32);
    expect(() => mergeHPCSwitchCatalog(JSON.stringify({ X2: { modelId: 'X2' } }))).toThrow();
  });
  it('override with an unknown speed key or lane speed is rejected', () => {
    const base = HPC_SWITCH_CATALOG['QM9700'];
    const bad = [{ ...base, portsPerCage: { 600: 2 } }, { ...base, laneGbps: 75 }];
    bad.forEach((b) =>
      expect(() => mergeHPCSwitchCatalog(JSON.stringify({ X: b }))).toThrow()
    );
  });
  it('every entry has a source URL', () => {
    [...Object.values(HPC_SWITCH_CATALOG), ...Object.values(HPC_NIC_CATALOG)].forEach((s) =>
      expect(s.sourceUrl).toMatch(/^https:\/\//)
    );
  });
});
