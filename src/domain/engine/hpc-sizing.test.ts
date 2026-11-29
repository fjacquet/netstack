import { describe, expect, it } from 'vitest';
import { DEFAULT_HPC_INPUT } from '../schemas/defaults';
import type { FabricCounts } from '../schemas/hpc-bom';
import type { HPCSizingInput } from '../schemas/hpc-input';
import { type RailPresetId, applyRailPreset } from '../catalog/hpc-rail-presets';
import { normalizeFabric } from '../catalog/hpc';
import { HPCSizingInputSchema } from '../schemas/hpc-input';
import { calculateHPCBOM, chunkRacks, diffFabricCounts } from './hpc-sizing';

const base: HPCSizingInput = {
  ...DEFAULT_HPC_INPUT,
  compute: { ...DEFAULT_HPC_INPUT.compute, nodeLeafMedium: 'optics' },
};
const withCompute = (c: Partial<HPCSizingInput['compute']>, o: Partial<HPCSizingInput> = {}): HPCSizingInput => ({
  ...base,
  ...o,
  compute: { ...base.compute, ...c },
});
const codes = (b: ReturnType<typeof calculateHPCBOM>) => b.advisories.map((a) => a.code);

describe('chunkRacks', () => {
  it('fills racks then leaves the remainder', () => {
    expect(chunkRacks(70, 32)).toEqual([{ serverCount: 32 }, { serverCount: 32 }, { serverCount: 6 }]);
  });
});

describe('calculateHPCBOM reference fixture', () => {
  const bom = calculateHPCBOM(base);
  it('sizes a 2-level fabric', () => {
    expect(bom.compute?.levels).toBe(2);
    expect(bom.compute?.target).toMatchObject({ leafs: 32, spines: 16 });
  });
  it('orders the quoted phase', () => {
    expect(bom.compute?.toOrder).toMatchObject({ leafs: 8, spines: 16, ufmAppliances: 0 });
    expect(bom.compute?.toOrder.cabling.find((c) => c.tier === 'node-leaf')).toMatchObject({
      links: 256, cables: 256, switchTransceivers: 128, nicTransceivers: 256,
    });
    expect(bom.frontendBom?.racks).toBe(8);
  });
  it('pro-rata orders fewer spines and warns about recabling', () => {
    const b = calculateHPCBOM({ ...base, spinePolicy: 'pro-rata' });
    expect(b.compute?.toOrder.spines).toBe(4);
    expect(codes(b).filter((c) => c === 'HPC_RECABLING_REQUIRED')).toHaveLength(1);
  });
  it('adds UFM appliances above the internal SM limit, with 3 levels', () => {
    const b = calculateHPCBOM({ ...base, targetNodes: 3000 });
    expect(b.compute?.toOrder.ufmAppliances).toBe(2);
    expect(b.compute?.levels).toBe(3);
    expect(b.compute?.target).toMatchObject({ leafs: 94, aggregations: 96, spines: 64 });
    const link = (tier: string) => b.compute?.target.cabling.find((x) => x.tier === tier)?.links;
    expect(link('leaf-upper')).toBe(3008);
    expect(link('aggregation-spine')).toBe(3072);
  });
});

describe('calculateHPCBOM phases', () => {
  it('quoteNodes 0 orders nothing and has no frontend', () => {
    const b = calculateHPCBOM({ ...base, quoteNodes: 0 });
    const o = b.compute?.toOrder;
    expect([o?.leafs, o?.aggregations, o?.spines, o?.ufmAppliances]).toEqual([0, 0, 0, 0]);
    expect(o?.cabling.every((c) => c.links + c.cables + c.switchTransceivers + c.nicTransceivers === 0)).toBe(true);
    expect(b.frontendBom).toBeNull();
  });
  it('deployed = target orders nothing', () => {
    const b = calculateHPCBOM({ ...base, deployedNodes: 1024, quoteNodes: 0 });
    const o = b.compute?.toOrder;
    expect([o?.leafs, o?.aggregations, o?.spines, o?.ufmAppliances]).toEqual([0, 0, 0, 0]);
    expect(b.frontendBom).toBeNull();
  });
  it('day-one second phase orders no spines', () => {
    const b = calculateHPCBOM({ ...base, deployedNodes: 256, quoteNodes: 256 });
    expect(b.compute?.toOrder).toMatchObject({ spines: 0, leafs: 8 });
  });
  it('rejects deployed + quote above target', () => {
    const b = calculateHPCBOM({ ...base, deployedNodes: 1000, quoteNodes: 100 });
    expect(b.violations.map((v) => v.code)).toContain('HPC_NODE_COUNT_EXCEEDS_TARGET');
    expect(b.compute).toBeNull();
  });
});

describe('calculateHPCBOM fabric checks', () => {
  it('flags Ethernet tech with an InfiniBand leaf', () => {
    const b = calculateHPCBOM(withCompute({ tech: 'ethernet' }));
    expect(b.violations.map((v) => v.code)).toContain('HPC_SWITCH_TECH_MISMATCH');
    expect(b.compute).toBeNull();
  });
  it('sizes ConnectX-8 Ethernet with two links per cage', () => {
    const b = calculateHPCBOM(
      withCompute(
        { tech: 'ethernet', nicModel: 'CX8-C8180', leafModel: 'SN5600', spineModel: 'SN5600' },
        { targetNodes: 128, quoteNodes: 128 },
      ),
    );
    expect(b.compute?.target.leafs).toBe(4);
  });
  it('reports capacity exceeded', () => {
    const b = calculateHPCBOM({ ...base, targetNodes: 70000, quoteNodes: 0 });
    expect(b.violations).toContainEqual({
      code: 'HPC_FABRIC_CAPACITY_EXCEEDED', fabric: 'compute', endpoints: 70000, maxEndpoints: 65536,
    });
    expect(b.compute).toBeNull();
  });
  it('sizes the storage fabric independently', () => {
    const b = calculateHPCBOM({ ...base, storage: { ...base.compute, nicsPerNode: 1 } });
    expect(b.storage).not.toBeNull();
    expect(b.storage?.fabric).toBe('storage');
  });
  it('warns when DAC exceeds reach', () => {
    const b = calculateHPCBOM(withCompute({ nodeLeafMedium: 'dac' }));
    expect(b.advisories).toContainEqual(expect.objectContaining({ code: 'HPC_REACH_EXCEEDED', maxReachM: 2 }));
  });
});

describe('calculateHPCBOM link speed range', () => {
  const eth = (c: Partial<HPCSizingInput['compute']>, o: Partial<HPCSizingInput> = {}) =>
    calculateHPCBOM(withCompute({ tech: 'ethernet', switchMedium: 'optics', ...c }, { targetNodes: 1024, quoteNodes: 1024, ...o }));
  it('sizes a 100G Ethernet fabric on SN4600C + ConnectX-6 VPI', () => {
    const b = eth({ nicModel: 'CX6-VPI-200', leafModel: 'SN4600C', spineModel: 'SN4600C', linkSpeedGbps: 100, nodeLeafMedium: 'aoc', switchMedium: 'aoc' }, { targetNodes: 256, quoteNodes: 256 });
    expect(b.compute).toMatchObject({ speedGbps: 100, levels: 2 });
    expect(b.compute?.target).toMatchObject({ leafs: 8, spines: 4 });
    expect(codes(b)).not.toContain('HPC_UNVERIFIED_CATALOG');
  });
  it('sizes an 800G fabric on Z9964F-ON + ConnectX-9 (128 ports per switch)', () => {
    const b = eth({ nicModel: 'CX9-C9180', leafModel: 'Z9964F-ON', spineModel: 'Z9964F-ON', linkSpeedGbps: 800 });
    expect(b.compute?.speedGbps).toBe(800);
    expect(b.compute?.target).toMatchObject({ leafs: 16, spines: 8 });
    expect(b.violations.filter((v) => v.code.startsWith('HPC_'))).toEqual([]);
  });
  it('sizes an 800G fabric with ConnectX-8 InfiniBand against Q3400-RA', () => {
    const b = calculateHPCBOM(withCompute({ nicModel: 'CX8-C8180', leafModel: 'Q3400-RA', spineModel: 'Q3400-RA', linkSpeedGbps: 800 }));
    expect(b.compute?.speedGbps).toBe(800);
    // 144 ports: 72 down + 72 up per leaf; 15 leafs x 72 uplinks / 144 = 7.5 -> 8 spines
    expect(b.compute?.target).toMatchObject({ leafs: 15, spines: 8 });
    // 144 ports: 72 down + 72 up per leaf; 15 leafs x 72 uplinks / 144 = 7.5 -> 8 spines
    expect(b.compute?.target).toMatchObject({ leafs: 15, spines: 8 });
  });
  it('QM8700 fabrics under 2048 endpoints use the internal SM, above they need UFM', () => {
    const qm = { nicModel: 'CX6-VPI-200' as const, leafModel: 'QM8700' as const, spineModel: 'QM8700' as const, linkSpeedGbps: 200 as const };
    const small = calculateHPCBOM(withCompute(qm, { targetNodes: 1024, quoteNodes: 1024 }));
    expect(small.compute?.toOrder.ufmAppliances).toBe(0);
    const big = calculateHPCBOM(withCompute(qm, { targetNodes: 2049, quoteNodes: 2049 }));
    expect(big.compute?.toOrder.ufmAppliances).toBe(2);
  });
  it('flags an unverified NIC', () => {
    const b = eth({ nicModel: 'CX6DX-100', leafModel: 'SN4600C', spineModel: 'SN4600C', linkSpeedGbps: 100 });
    expect(b.advisories).toContainEqual({ code: 'HPC_UNVERIFIED_CATALOG', modelId: 'CX6DX-100' });
  });
  it('rejects a link speed the NIC does not offer, naming the NIC', () => {
    const b = calculateHPCBOM(withCompute({ linkSpeedGbps: 800 }));
    expect(b.violations).toContainEqual({ code: 'HPC_SPEED_UNSUPPORTED', fabric: 'compute', modelId: 'CX7-OSFP', speedGbps: 800 });
    expect(b.compute).toBeNull();
  });
  it('rejects a link speed the leaf/spine does not offer, naming the switch', () => {
    const b = eth({ nicModel: 'CX9-C9180', leafModel: 'SN4700', spineModel: 'SN4700', linkSpeedGbps: 800 });
    expect(b.violations).toContainEqual({ code: 'HPC_SPEED_UNSUPPORTED', fabric: 'compute', modelId: 'SN4700', speedGbps: 800 });
  });
  it('uses the NIC mode matching the speed (ConnectX-8 Ethernet: 200G gives 4 links per cage)', () => {
    const b = eth({ nicModel: 'CX8-C8180', leafModel: 'SN5600', spineModel: 'SN5600', linkSpeedGbps: 200 }, { targetNodes: 128, quoteNodes: 128 });
    expect(b.compute?.toOrder.cabling.find((c) => c.tier === 'node-leaf')?.links).toBe(512);
  });
});

describe('calculateHPCBOM advisories on unverified and rounded fabrics', () => {
  const z9432 = withCompute(
    { tech: 'ethernet', leafModel: 'Z9432F-ON', spineModel: 'Z9432F-ON', blockingRatio: 2 },
    { targetNodes: 21, quoteNodes: 21, deployedNodes: 0 },
  );
  const b = calculateHPCBOM(z9432);
  it('flags unverified models once across both fabrics', () => {
    const f = { ...base.compute, tech: 'ethernet' as const, nicModel: 'CX6DX-100' as const, leafModel: 'SN4600C' as const, spineModel: 'SN4600C' as const, linkSpeedGbps: 100 as const, nodeLeafMedium: 'aoc' as const, switchMedium: 'aoc' as const };
    const u = calculateHPCBOM({ ...base, compute: f, storage: f }).advisories.filter((a) => a.code === 'HPC_UNVERIFIED_CATALOG');
    expect(u).toEqual([{ code: 'HPC_UNVERIFIED_CATALOG', modelId: 'CX6DX-100' }]);
  });
  it('flags spine rounding', () => {
    expect(b.advisories).toContainEqual({
      code: 'HPC_SPINE_ROUNDING', fabric: 'compute', requiredSpines: 2, roundedSpines: 11, uplinksPerLeaf: 11,
    });
  });
});

describe('diffFabricCounts', () => {
  const mk = (n: number): FabricCounts => ({
    leafs: 10 * n, aggregations: n, spines: 2 * n, ufmAppliances: n,
    cabling: [{ tier: 'node-leaf', medium: 'aoc', links: 5 * n, cables: 4 * n, switchTransceivers: 3 * n, nicTransceivers: n }],
  });
  it('subtracts numbers and keeps tier/medium', () => {
    expect(diffFabricCounts(mk(3), mk(1))).toEqual({
      leafs: 20, aggregations: 2, spines: 4, ufmAppliances: 2,
      cabling: [{ tier: 'node-leaf', medium: 'aoc', links: 10, cables: 8, switchTransceivers: 6, nicTransceivers: 2 }],
    });
  });
});

describe('calculateHPCBOM mixed ports-per-cage', () => {
  const upperOptics = (leafModel: 'Z9432F-ON' | 'SN5600', spineModel: 'Z9432F-ON' | 'SN5600') =>
    calculateHPCBOM(
      withCompute(
        { tech: 'ethernet', leafModel, spineModel, switchMedium: 'optics' },
        { targetNodes: 128, quoteNodes: 128 },
      ),
    ).compute?.target.cabling.find((t) => t.tier === 'leaf-upper');
  it('Z9432F leaf (1/cage) + SN5600 spine (2/cage): 128 + 64 transceivers', () => {
    expect(upperOptics('Z9432F-ON', 'SN5600')).toMatchObject({ links: 128, switchTransceivers: 192 });
  });
  it('SN5600 leaf (2/cage) + Z9432F spine (1/cage): 64 + 128 transceivers', () => {
    expect(upperOptics('SN5600', 'Z9432F-ON')).toMatchObject({ links: 128, switchTransceivers: 192 });
  });
});

describe('calculateHPCBOM unverified reach', () => {
  const ids = (b: ReturnType<typeof calculateHPCBOM>) =>
    b.advisories.flatMap((a) => (a.code === 'HPC_UNVERIFIED_CATALOG' ? [a.modelId] : []));
  it('flags a used tier whose reach cell is unverified (AOC at 100G lanes is verified, DAC is not)', () => {
    expect(ids(calculateHPCBOM(withCompute({ nodeLeafMedium: 'aoc' })))).not.toContain('reach:aoc@100G');
    expect(ids(calculateHPCBOM(withCompute({ nodeLeafMedium: 'dac' })))).toEqual(['reach:dac@100G']);
  });
  it('flags optics at 25G lanes (reach depends on the optic type)', () => {
    const b = calculateHPCBOM(
      withCompute({ tech: 'ethernet', nicModel: 'P1400GD', linkSpeedGbps: 100, leafModel: 'S5232F-ON', spineModel: 'S5232F-ON', nodeLeafMedium: 'optics', switchMedium: 'optics' }),
    );
    expect(ids(b)).toContain('reach:optics@25G');
  });
  it('dedupes the flag when both tiers use the same unverified cell', () => {
    const b = calculateHPCBOM(withCompute({ nodeLeafMedium: 'dac', switchMedium: 'dac' }));
    expect(ids(b).filter((i) => i === 'reach:dac@100G')).toHaveLength(1);
  });
});

describe('calculateHPCBOM dual-cage NICs (R16: every cage is cabled)', () => {
  const eth = (nicModel: 'P2100G' | 'P1400GD', linkSpeedGbps: 100, cabledCagesPerNic?: number) =>
    calculateHPCBOM(
      withCompute(
        { tech: 'ethernet', nicModel, linkSpeedGbps, cabledCagesPerNic, leafModel: 'SN5600', spineModel: 'SN5600', nodeLeafMedium: 'optics' },
        { deployedNodes: 0, quoteNodes: 1024, targetNodes: 1024 },
      ),
    ).compute;
  const nodeLeaf = (s: ReturnType<typeof eth>) => s?.target.cabling.find((t) => t.tier === 'node-leaf');
  it('P2100G at 1024 nodes carries 2048 links and 2048 NIC optics', () => {
    expect(nodeLeaf(eth('P2100G', 100))).toMatchObject({ links: 2048, nicTransceivers: 2048 });
  });
  it('cabledCagesPerNic 1 on a P2100G behaves like a single-cage NIC', () => {
    const one = eth('P2100G', 100, 1);
    expect(nodeLeaf(one)).toMatchObject({ links: 1024, nicTransceivers: 1024 });
    expect(one?.target.leafs).toBe(eth('P1400GD', 100)?.target.leafs);
  });
  it('doubles the leafs of a single-cage NIC at the same speed', () => {
    expect(eth('P2100G', 100)?.target.leafs).toBe(2 * (eth('P1400GD', 100)?.target.leafs ?? 0));
  });
});

describe('calculateHPCBOM multi-plane', () => {
  const cx8 = { nicModel: 'CX8-C8180' as const }; // IB 400G = 2 links per cage
  it('planes 1 equals today (absent and explicit 1 give the same BOM)', () => {
    const { input: _a, ...a } = calculateHPCBOM(withCompute(cx8));
    const { input: _b, ...b } = calculateHPCBOM(withCompute({ ...cx8, planes: 1 }));
    expect(b).toEqual(a);
    expect(calculateHPCBOM(base).compute?.planes).toBe(1);
  });
  it('CX-8 over 2 planes: per-plane UFM rule, totals ×2, NIC optics per cage', () => {
    const one = calculateHPCBOM(withCompute(cx8)).compute;
    const two = calculateHPCBOM(withCompute({ ...cx8, planes: 2 })).compute;
    expect(one?.target).toMatchObject({ leafs: 64, spines: 32, ufmAppliances: 2 }); // 2048 > 2000 SM
    expect(two?.target).toMatchObject({ leafs: 64, spines: 32, ufmAppliances: 0 }); // 1024 per plane
    expect(two).toMatchObject({ planes: 2, levels: 2, down: 32, up: 32 });
    const nl = two?.target.cabling.find((c) => c.tier === 'node-leaf');
    expect(nl).toMatchObject({ links: 2048, nicTransceivers: 1024, switchTransceivers: 1024 });
    expect(two?.target.cabling.find((c) => c.tier === 'leaf-upper')?.links).toBe(2048);
  });
  it('8 NICs over 4 planes stay 2-level where one plane needs 3', () => {
    const eight = { nicModel: 'CX7-OSFP' as const, nicsPerNode: 8 };
    expect(calculateHPCBOM(withCompute(eight)).compute?.levels).toBe(3);
    const four = calculateHPCBOM(withCompute({ ...eight, planes: 4 })).compute;
    expect(four).toMatchObject({ planes: 4, levels: 2 });
    expect(four?.target).toMatchObject({ leafs: 256, aggregations: 0, spines: 128, ufmAppliances: 8 });
    expect(four?.toOrder).toMatchObject({ leafs: 64, spines: 128 }); // day-one, 256 of 1024 nodes
  });
  it('rejects an uneven split', () => {
    const b = calculateHPCBOM(withCompute({ planes: 2 })); // CX7-OSFP, 1 link per node
    expect(b.compute).toBeNull();
    expect(b.violations).toContainEqual({ code: 'HPC_PLANE_SPLIT_UNEVEN', fabric: 'compute', linksPerNode: 1, planes: 2 });
  });
  it('advisories compare fabric totals', () => {
    const day = calculateHPCBOM(withCompute({ ...cx8, planes: 2 }));
    expect(day.advisories.some((a) => a.code === 'HPC_SPINE_ROUNDING')).toBe(false); // 16 per plane, unrounded
    const b = calculateHPCBOM(withCompute({ ...cx8, planes: 2 }, { spinePolicy: 'pro-rata' }));
    const r = b.advisories.find((a) => a.code === 'HPC_RECABLING_REQUIRED');
    expect(r).toMatchObject({ targetSpines: 32, spinesThisPhase: 8 });
  });
  it('rounding advisory reports fabric totals (per plane x planes)', () => {
    const z = { tech: 'ethernet' as const, leafModel: 'Z9432F-ON' as const, spineModel: 'Z9432F-ON' as const, blockingRatio: 2, nicsPerNode: 2 };
    const o = { targetNodes: 21, quoteNodes: 21, deployedNodes: 0 };
    const rounding = (c: Partial<HPCSizingInput['compute']>) =>
      calculateHPCBOM(withCompute({ ...z, ...c }, o)).advisories.find((a) => a.code === 'HPC_SPINE_ROUNDING');
    expect(rounding({})).toMatchObject({ requiredSpines: 2, roundedSpines: 11 });
    expect(rounding({ planes: 2 })).toMatchObject({ requiredSpines: 4, roundedSpines: 22 });
  });
  it('forceUfm with 2 planes gives 4 UFM appliances', () => {
    expect(calculateHPCBOM(withCompute({ ...cx8, planes: 2, forceUfm: true })).compute?.target.ufmAppliances).toBe(4);
  });
  it('storage planes are independent of compute', () => {
    const b = calculateHPCBOM({ ...base, storage: { ...base.compute, ...cx8, planes: 2 } });
    expect(b.compute?.planes).toBe(1);
    expect(b.storage?.planes).toBe(2);
  });
});

describe('calculateHPCBOM rail-optimized', () => {
  const railIn = (id: RailPresetId, nodes: number, o: Partial<HPCSizingInput> = {}): HPCSizingInput => ({
    ...base, targetNodes: nodes, quoteNodes: nodes, deployedNodes: 0, ...o, compute: applyRailPreset(base.compute, id),
  });
  const size = (id: RailPresetId, nodes: number, o: Partial<HPCSizingInput> = {}) => calculateHPCBOM(railIn(id, nodes, o));
  const check = (id: RailPresetId) => (nodes: number, leafs: number, spines: number) =>
    expect(size(id, nodes).compute?.target).toMatchObject({ leafs, spines });

  it.each([[32, 8, 4], [64, 16, 8], [96, 24, 16], [128, 32, 16]])('DGX H100 %i nodes: %i leafs, %i spines (RA table)', check('dgx-h100'));
  it.each([[288, 16, 8], [576, 32, 18], [1152, 64, 36], [2304, 128, 72]])('DGX GB300 %i trays: %i leafs, %i spines (RA table)', check('dgx-gb300'));
  it.each([[36, 8, 4], [72, 16, 6], [144, 32, 12]])('NVL72 GB300 %i trays: %i leafs, %i spines (RA 4/8/12: 4 SU is the documented gap, 8 SU matches)', check('nvl72-gb300-spx'));
  it('DGX H100 128 nodes at 2:1 uses 32 down and 16 up per leaf', () => {
    const i = railIn('dgx-h100', 128);
    const c = calculateHPCBOM({ ...i, compute: { ...i.compute, blockingRatio: 2 } }).compute;
    expect(c?.target).toMatchObject({ leafs: 32, spines: 8 });
    expect(c).toMatchObject({ down: 32, up: 16, oversubscriptionRatio: 2 });
  });

  it('buys the full SU for a partial one and advises', () => {
    const b = size('dgx-h100', 40);
    expect(b.compute?.target.leafs).toBe(16);
    expect(b.advisories.filter((a) => a.code === 'HPC_RAIL_PARTIAL_SU')).toEqual([
      { code: 'HPC_RAIL_PARTIAL_SU', fabric: 'compute', nodes: 40, suNodes: 32, freeSlots: 24 },
    ]);
    expect(b.compute?.target.cabling.find((t) => t.tier === 'node-leaf')?.links).toBe(320);
  });
  it('GB300 100 trays: an SU spans 2 leafs per rail (fat-tree would give 6)', () => check('dgx-gb300')(100, 8, 4));
  it('reports free slots of a 10-node SU', () => {
    const b = size('dgx-h100', 10);
    expect(b.compute?.target.leafs).toBe(8);
    expect(b.advisories.find((a) => a.code === 'HPC_RAIL_PARTIAL_SU')).toMatchObject({ freeSlots: 22 });
  });
  it('phases: day-one buys all spines first, pro-rata grows them', () => {
    const o = { deployedNodes: 32, quoteNodes: 32, targetNodes: 128 };
    const day = size('dgx-h100', 128, o).compute;
    expect(day?.toOrder).toMatchObject({ leafs: 8, spines: 0 });
    expect(day?.existing.spines).toBe(16);
    const pro = size('dgx-h100', 128, { ...o, spinePolicy: 'pro-rata' }).compute;
    expect(pro?.existing.spines).toBe(4);
    expect(pro?.toOrder.spines).toBe(4);
  });
  it.each([[512, 128, 128, 64], [1024, 256, 256, 128], [2048, 512, 512, 256]])(
    'DGX H100 %i nodes: 3 levels %i/%i/%i (RA Table 3)',
    (nodes, leafs, aggregations, spines) => {
      const c = size('dgx-h100', nodes).compute;
      expect(c?.levels).toBe(3);
      expect(c?.target).toMatchObject({ leafs, aggregations, spines });
    },
  );
  it.each([[288, 64, 48, 18, 3], [576, 128, 96, 36, 6], [1152, 256, 192, 72, 12], [2304, 512, 384, 144, 24]])(
    'DGX GB200 %i trays: %i/%i/%i (RA)',
    (nodes, leafs, aggregations, spines, corePerGroup) => {
      const c = size('dgx-gb200', nodes).compute;
      expect(c?.target).toMatchObject({ leafs, aggregations, spines });
      expect(c?.rail).toMatchObject({ spinesPerPod: 6, corePerGroup, podLeafs: 8 });
    },
  );
  it('H100 rail, 8 NICs over 2 planes, 1024 nodes: 2 x per-plane 128 leafs / 128 aggregations / 64 core', () => {
    const i = railIn('dgx-h100', 1024);
    const c = calculateHPCBOM({ ...i, compute: { ...i.compute, planes: 2 } }).compute;
    expect(c?.levels).toBe(3);
    expect(c?.target).toMatchObject({ leafs: 256, aggregations: 256, spines: 128 });
  });
  it('DGX H100 stays 2 levels at 256 nodes and goes 3 levels at 288', () => {
    expect(size('dgx-h100', 256).compute).toMatchObject({ levels: 2, target: { leafs: 64, spines: 32 } });
    expect(size('dgx-h100', 288).compute?.levels).toBe(3);
  });
  it('GB200 216 trays (12 racks): 48 leafs, 8 pods, 48 aggregations, 18 spines', () => {
    const c = size('dgx-gb200', 216).compute;
    expect(c?.target).toMatchObject({ leafs: 48, aggregations: 48, spines: 18 });
    expect(c?.rail?.pods).toBe(8);
  });
  it('H100 phased 512 + 512 -> 2048: day-one buys the core first, pro-rata grows it', () => {
    const o = { deployedNodes: 512, quoteNodes: 512 };
    const day = size('dgx-h100', 2048, o).compute;
    expect(day?.toOrder).toMatchObject({ leafs: 128, aggregations: 128, spines: 0 });
    const pro = size('dgx-h100', 2048, { ...o, spinePolicy: 'pro-rata' });
    expect(pro.compute?.existing.spines).toBe(64);
    expect(pro.compute?.toOrder.spines).toBe(64);
    expect(pro.advisories.map((a) => a.code)).toContain('HPC_RECABLING_REQUIRED');
  });
  it('GB200 288 trays cabling: aggregation-spine 48 x 24, leaf-upper 64 x 18', () => {
    const t = size('dgx-gb200', 288).compute?.target.cabling;
    expect(t?.find((x) => x.tier === 'aggregation-spine')?.links).toBe(1152);
    expect(t?.find((x) => x.tier === 'leaf-upper')?.links).toBe(1152);
  });
  it.each([['dgx-h100', 8224, 65, 64], ['dgx-gb200', 2320, 68, 64]] as const)(
    'raises the pod limit: %s %i nodes gives %i pods',
    (id, nodes, pods, maxPods) => {
      const b = size(id, nodes);
      expect(b.compute).toBeNull();
      expect(b.violations).toContainEqual({ code: 'HPC_RAIL_POD_LIMIT', fabric: 'compute', pods, maxPods });
    },
  );
  it('NVL72 with one plane has 8 rails', () => {
    const i = railIn('nvl72-gb300-spx', 36);
    const b = calculateHPCBOM({ ...i, compute: { ...i.compute, planes: 1 } }).compute;
    expect(b?.rail?.railsPerPlane).toBe(8);
    expect(b?.target.leafs).toBe(8);
  });
  it('ignores rail on storage', () => {
    const plain = calculateHPCBOM({ ...base, storage: base.compute });
    const railed = calculateHPCBOM({ ...base, storage: { ...base.compute, rail: { suNodes: 32 } } });
    expect(railed.storage).toEqual(plain.storage);
    expect(railed.storage?.rail).toBeNull();
  });
  it('fat-tree has no rail block', () => expect(calculateHPCBOM(base).compute?.rail).toBeNull());
});

describe('calculateHPCBOM Dragonfly+', () => {
  const dfIn = (nodes: number, o: Partial<HPCSizingInput> = {}, c: Partial<HPCSizingInput['compute']> = {}): HPCSizingInput => ({
    ...base, targetNodes: nodes, quoteNodes: nodes, deployedNodes: 0, ...o, compute: { ...base.compute, dragonfly: {}, ...c },
  });
  const size = (...a: Parameters<typeof dfIn>) => calculateHPCBOM(dfIn(...a));
  const tier = (counts: FabricCounts | undefined, t: string) => counts?.cabling.find((x) => x.tier === t);
  const leonardo = { nicModel: 'CX6-VPI-200', linkSpeedGbps: 200, nicsPerNode: 2, leafModel: 'QM8700', spineModel: 'QM8700', dragonfly: { leafsPerGroup: 18, spinesPerGroup: 18 } } as const;

  it('default shape at 4096 nodes', () => {
    const c = size(4096).compute;
    expect(c?.dragonfly).toEqual({
      leafsPerGroup: 32, spinesPerGroup: 32, linksPerLeafSpine: 1, groups: 4, maxGroups: 1025, globalPortsPerGroup: 1024, linksPerGroupPair: 341,
    });
    expect(c?.target).toMatchObject({ leafs: 128, spines: 128, aggregations: 0 });
    expect(tier(c?.target, 'global')?.links).toBe(2046);
    expect(c?.rail).toBeNull();
    expect(Object.is(tier(calculateHPCBOM(dfIn(4096, { quoteNodes: 0 })).compute?.existing, 'global')?.links, 0)).toBe(true);
  });
  it('Leonardo approximation (200G x2 per node for 4xHDR100; leaf 20 down / 18 up, ~1.11:1)', () => {
    const c = size(4140, {}, leonardo).compute;
    expect(c?.dragonfly).toEqual({
      leafsPerGroup: 18, spinesPerGroup: 18, linksPerLeafSpine: 1, groups: 23, maxGroups: 397, globalPortsPerGroup: 396, linksPerGroupPair: 18,
    });
    expect(c?.target).toMatchObject({ leafs: 414, spines: 414, aggregations: 0 });
    expect(tier(c?.target, 'global')?.links).toBe(4554);
  });
  it('raises the group limit', () => {
    const b = size(71640, {}, leonardo);
    expect(b.compute).toBeNull();
    expect(b.violations).toContainEqual({ code: 'HPC_DRAGONFLY_GROUP_LIMIT', fabric: 'compute', groups: 398, maxGroups: 397 });
  });
  it('a shape without global ports allows one group', () => {
    const b = size(4096, {}, { dragonfly: { leafsPerGroup: 64 } });
    expect(b.violations).toContainEqual({ code: 'HPC_DRAGONFLY_GROUP_LIMIT', fabric: 'compute', groups: 2, maxGroups: 1 });
  });
  it('pro-rata growth from 1 group to 4 orders global cables without recabling', () => {
    const first = size(4096, { quoteNodes: 1024, spinePolicy: 'pro-rata' });
    expect(first.compute?.toOrder).toMatchObject({ leafs: 32, spines: 32 });
    expect(tier(first.compute?.toOrder, 'global')?.links).toBe(0);
    const next = size(4096, { deployedNodes: 1024, quoteNodes: 3072, spinePolicy: 'pro-rata' });
    expect(next.compute?.toOrder.spines).toBe(96);
    expect(tier(next.compute?.toOrder, 'global')?.links).toBe(2046);
    expect(codes(first)).not.toContain('HPC_RECABLING_REQUIRED');
    expect(codes(next)).not.toContain('HPC_RECABLING_REQUIRED');
  });
  it('day-one orders every spine in phase 1', () => {
    const o = size(4096, { quoteNodes: 1024 }).compute?.toOrder;
    expect(o?.spines).toBe(128);
    expect(tier(o, 'global')?.links).toBe(0);
  });
  it('DAC switch cabling keeps the global tier on optics', () => {
    const c = size(4096, {}, { switchMedium: 'dac' }).compute;
    expect(tier(c?.target, 'leaf-upper')?.medium).toBe('dac');
    expect(tier(c?.target, 'global')?.medium).toBe('optics');
  });
  it('is ignored on Ethernet', () => {
    const eth = { tech: 'ethernet', nicModel: 'CX7-OSFP', leafModel: 'SN5600', spineModel: 'SN5600', linkSpeedGbps: 400 } as const;
    const plain = calculateHPCBOM({ ...base, compute: { ...base.compute, ...eth } });
    const df = calculateHPCBOM({ ...base, compute: { ...base.compute, ...eth, dragonfly: {} } });
    expect(plain.compute).not.toBeNull();
    expect(df.compute).toEqual(plain.compute);
    expect(normalizeFabric({ ...base.compute, dragonfly: {}, tech: 'ethernet' }).dragonfly).toBeUndefined();
  });
  it('rejects rail together with dragonfly', () => {
    const railOnly = { ...base, compute: { ...base.compute, rail: { suNodes: 32 } } };
    expect(HPCSizingInputSchema.safeParse(railOnly).success).toBe(true);
    expect(HPCSizingInputSchema.safeParse({ ...railOnly, compute: { ...railOnly.compute, dragonfly: {} } }).success).toBe(false);
  });
  it('advises when the target fits one group', () => {
    const b = size(1024);
    expect(b.advisories).toContainEqual({ code: 'HPC_DRAGONFLY_SINGLE_GROUP', fabric: 'compute' });
    expect(b.compute?.dragonfly?.linksPerGroupPair).toBe(0);
  });
  it('two planes size per plane', () => {
    const c = size(2048, {}, { nicsPerNode: 4, planes: 2 }).compute;
    expect(c?.dragonfly).toMatchObject({ groups: 4, linksPerGroupPair: 341 });
    expect(c?.target).toMatchObject({ leafs: 256, spines: 256 });
  });
});
