import { describe, expect, it } from 'vitest';
import { buildTopologyGraph } from '@/features/topology/utils/buildTopologyGraph';
import { buildThreeTierTopologyGraph } from '@/features/topology/utils/buildThreeTierTopologyGraph';
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '../schemas/defaults';
import { corePortsUsed, spinePortsUsed } from './ports-used';
import { calculateBOM } from './sizing';
import { calculateThreeTierBOM } from './three-tier-sizing';

const border = { borderLeafModel: 'S5248F-ON', borderLeafCount: 2 } as const;
const usedBy = (graph: { nodes: { data: object }[] }, role: string) =>
  (graph.nodes.map((n) => n.data as { role?: string; usedPorts?: number }).find((d) => d.role === role))?.usedPorts;

describe('ports used per upper switch', () => {
  it('spine: one per leaf and border leaf, in line with the capacity alert', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, ...border, racks: Array.from({ length: 16 }, () => ({ serverCount: 16 })) });
    expect(spinePortsUsed(bom)).toBe(34);
    expect(usedBy(buildTopologyGraph(bom), 'spine')).toBe(34);
  });

  it('core: aggregation uplinks and border leaf links', () => {
    const bom = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...border });
    expect(corePortsUsed(bom)).toBe((bom.aggrCoreCables + bom.borderLeafCables) / 2);
    expect(usedBy(buildThreeTierTopologyGraph(bom), 'core')).toBe(corePortsUsed(bom));
  });
});
