import { describe, expect, it } from 'vitest';
import { HPCNicSpecSchema, HPCSwitchSpecSchema } from '../schemas/catalog';
import { DEFAULT_HPC_INPUT } from '../schemas/defaults';
import {
  HPC_NIC_CATALOG,
  HPC_REACH_M,
  HPC_SWITCH_CATALOG,
  logicalPorts,
  nicModelsFor,
  normalizeFabric,
  speedsFor,
  switchModelsFor,
} from './hpc';
import { calculateHPCBOM } from '../engine/hpc-sizing';
import { CAGE_FORMS, LANE_SPEEDS, LINK_SPEEDS } from './hpc-types';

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
  it('Q3400-RD has the Q3400-RA geometry', () => {
    expect(HPC_SWITCH_CATALOG['Q3400-RD']).toMatchObject({
      tech: 'infiniband', cages: 72, portsPerCage: { 800: 2 }, laneGbps: 200,
    });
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
    expect(cx8.modes.infiniband?.[0]).toEqual({ speedGbps: 800, linksPerCage: 1 });
    expect(cx8.modes.ethernet?.[0]).toEqual({ speedGbps: 400, linksPerCage: 2 });
  });
  it('XDR copper reach: passive 0.7 m, active 3 m', () => {
    expect(HPC_REACH_M[200].dac).toBe(0.7);
    expect(HPC_REACH_M[200]['active-copper']).toBe(3);
  });
  it('every entry has a source URL', () => {
    [...Object.values(HPC_SWITCH_CATALOG), ...Object.values(HPC_NIC_CATALOG)].forEach((s) =>
      expect(s.sourceUrl).toMatch(/^https:\/\//)
    );
  });
});

describe('HPC catalog speed range', () => {
  it('link speeds stop at 800G (1.6T is cage capacity only), lanes start at 25G', () => {
    expect(LINK_SPEEDS).toEqual([100, 200, 400, 800]);
    expect(LANE_SPEEDS).toEqual([25, 50, 100, 200]);
  });
  it('every switch and NIC entry parses with its zod schema', () => {
    Object.values(HPC_SWITCH_CATALOG).forEach((s) => expect(HPCSwitchSpecSchema.safeParse(s).error).toBeUndefined());
    Object.values(HPC_NIC_CATALOG).forEach((n) => expect(HPCNicSpecSchema.safeParse(n).error).toBeUndefined());
  });
  it('catalog keys equal modelIds', () => {
    Object.entries({ ...HPC_SWITCH_CATALOG, ...HPC_NIC_CATALOG }).forEach(([k, v]) => expect(v.modelId).toBe(k));
  });
  it('1.6T switches expose 128 ports at 800G, none at 1600', () => {
    for (const id of ['Z9964F-ON', 'SN6600'] as const) {
      expect(logicalPorts(HPC_SWITCH_CATALOG[id], 800)).toBe(128);
      expect(Object.keys(HPC_SWITCH_CATALOG[id].portsPerCage)).not.toContain('1600');
    }
  });
  it('a blank table cell stays unsupported (Z9864F-ON at 100G)', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['Z9864F-ON'], 100)).toBe(0);
  });
  it('25G-lane reach row exists', () => {
    expect(HPC_REACH_M[25].optics).toBe(500);
  });
});

describe('nicModelsFor', () => {
  it('offers no Broadcom NIC in InfiniBand, and Thor2 in Ethernet', () => {
    const ib = nicModelsFor('infiniband');
    expect(ib.some((id) => HPC_NIC_CATALOG[id].vendor === 'broadcom')).toBe(false);
    expect(ib).toContain('CX7-OSFP');
    expect(nicModelsFor('ethernet')).toContain('P1400GD');
  });
});

describe('speedsFor', () => {
  const eth = { ...DEFAULT_HPC_INPUT.compute, tech: 'ethernet' as const, leafModel: 'SN5600' as const, spineModel: 'SN5600' as const };
  it('intersects NIC modes with leaf and spine speeds, fastest first', () => {
    expect(speedsFor({ ...eth, nicModel: 'CX9-C9180' })).toEqual([800, 400, 200, 100]);
    expect(speedsFor({ ...eth, nicModel: 'CX8-C8180' })).toEqual([400, 200, 100]);
    expect(speedsFor({ ...eth, nicModel: 'CX8-C8180', spineModel: 'SN4700' })).toEqual([400, 200, 100]);
    expect(speedsFor({ ...eth, nicModel: 'CX6-VPI-200', leafModel: 'SN4700', spineModel: 'SN4700' })).toEqual([200, 100]);
  });
  it('is empty when the NIC has no mode for the tech', () => {
    expect(speedsFor({ ...DEFAULT_HPC_INPUT.compute, nicModel: 'P1400GD' })).toEqual([]);
  });
});

describe('normalizeFabric', () => {
  const ib = DEFAULT_HPC_INPUT.compute;
  it('clamps cabledCagesPerNic to the NIC cages and drops it on a 1-cage NIC', () => {
    const dual = { ...ib, tech: 'ethernet' as const, nicModel: 'P2100G' as const, leafModel: 'SN5600' as const, spineModel: 'SN5600' as const, linkSpeedGbps: 100 as const };
    expect(normalizeFabric({ ...dual, cabledCagesPerNic: 5 }).cabledCagesPerNic).toBe(2);
    expect(normalizeFabric({ ...dual, nicModel: 'P1400GD', cabledCagesPerNic: 2 }).cabledCagesPerNic).toBeUndefined();
  });
  it('is the identity on a consistent fabric', () => {
    expect(normalizeFabric(ib)).toEqual(ib);
  });
  it('moves leaf/spine to the tech, keeping models that already match', () => {
    const next = normalizeFabric({ ...ib, tech: 'ethernet' });
    expect(HPC_SWITCH_CATALOG[next.leafModel].tech).toBe('ethernet');
    expect(HPC_SWITCH_CATALOG[next.spineModel].tech).toBe('ethernet');
    const mixed = normalizeFabric({ ...ib, spineModel: 'SN5600' });
    expect(mixed.leafModel).toBe(ib.leafModel);
    expect(HPC_SWITCH_CATALOG[mixed.spineModel].tech).toBe('infiniband');
    const eth = normalizeFabric({ ...ib, tech: 'ethernet', leafModel: 'SN5600' });
    expect(eth.leafModel).toBe('SN5600');
    expect(HPC_SWITCH_CATALOG[eth.spineModel].tech).toBe('ethernet');
  });
  it('replaces a NIC that does not support the tech, keeps one that does', () => {
    const back = normalizeFabric({ ...ib, nicModel: 'P1400GD' });
    expect(back.nicModel).toBe('CX7-OSFP');
    expect(normalizeFabric({ ...ib, tech: 'ethernet', nicModel: 'P1400GD' }).nicModel).toBe('P1400GD');
  });
  it('leaves the speed unchanged when NIC, leaf and spine share none', () => {
    const f = { ...ib, nicModel: 'CX8-C8180' as const, leafModel: 'SB7800' as const, spineModel: 'SB7800' as const, linkSpeedGbps: 800 as const };
    expect(speedsFor(f)).toEqual([]);
    expect(normalizeFabric(f).linkSpeedGbps).toBe(800);
    expect(calculateHPCBOM({ ...DEFAULT_HPC_INPUT, compute: f }).violations).toContainEqual(
      expect.objectContaining({ code: 'HPC_SPEED_UNSUPPORTED', modelId: 'SB7800' }),
    );
  });
  it('picks the fastest common speed when the current one is unsupported', () => {
    const f = normalizeFabric({ ...ib, tech: 'ethernet', nicModel: 'CX9-C9180', leafModel: 'SN5600', spineModel: 'SN5600', linkSpeedGbps: 100 });
    expect(f.linkSpeedGbps).toBe(100);
    const g = normalizeFabric({ ...f, leafModel: 'SN4700', spineModel: 'SN4700', linkSpeedGbps: 800 });
    expect(g.linkSpeedGbps).toBe(400);
  });
});

describe('HPC cage form factor', () => {
  it('every switch and NIC has a cage from the enum', () => {
    for (const spec of [...Object.values(HPC_SWITCH_CATALOG), ...Object.values(HPC_NIC_CATALOG)]) {
      expect(CAGE_FORMS, spec.modelId).toContain(spec.cage);
    }
  });
  it('maps the anchor models', () => {
    expect(HPC_SWITCH_CATALOG['QM9700'].cage).toBe('OSFP');
    expect(HPC_NIC_CATALOG['CX7-QSFP112'].cage).toBe('QSFP112');
  });
});
