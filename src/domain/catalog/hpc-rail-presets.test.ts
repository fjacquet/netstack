import { describe, expect, it } from 'vitest';
import { FabricInputSchema } from '../schemas/hpc-input';
import { DEFAULT_HPC_INPUT } from '../schemas/defaults';
import { HPC_SWITCH_CATALOG, nicModelsFor, speedsFor, switchModelsFor } from './hpc';
import { RAIL_PRESET_IDS, RAIL_PRESETS, applyRailPreset } from './hpc-rail-presets';

describe('rail presets', () => {
  it.each(RAIL_PRESET_IDS)('%s fields parse and are coherent', (id) => {
    const { fields } = RAIL_PRESETS[id];
    expect(FabricInputSchema.partial().safeParse(fields).success).toBe(true);
    expect(HPC_SWITCH_CATALOG[fields.leafModel].tech).toBe(fields.tech);
    expect(HPC_SWITCH_CATALOG[fields.spineModel].tech).toBe(fields.tech);
    expect(switchModelsFor(fields.tech)).toContain(fields.leafModel);
    expect(nicModelsFor(fields.tech)).toContain(fields.nicModel);
    expect(speedsFor(applyRailPreset(DEFAULT_HPC_INPUT.compute, id))).toContain(fields.linkSpeedGbps);
  });

  it('nvl72-gb300-spx sets planes, ratio and rail', () => {
    const f = applyRailPreset(DEFAULT_HPC_INPUT.compute, 'nvl72-gb300-spx');
    expect(f).toMatchObject({ planes: 2, blockingRatio: 1, rail: { suNodes: 18, susPerRailLeaf: 2 } });
  });

  it('dgx-gb200 models a rack as the SU and 8 racks as a pod', () => {
    const f = applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-gb200');
    expect(f).toMatchObject({ nicsPerNode: 4, rail: { suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 } });
  });
});
