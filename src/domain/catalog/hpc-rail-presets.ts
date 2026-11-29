/**
 * Rail-optimized presets: fill a compute fabric from NVIDIA reference architectures
 * (docs/reference/rail-optimized-reference-architectures.md, ADR-0030).
 * Presets touch only fabric fields, never node counts, phases or racks.
 */
import type { FabricInput } from '../schemas/hpc-input';

export const RAIL_PRESET_IDS = ['dgx-h100', 'dgx-gb200', 'dgx-gb300', 'nvl72-gb300-spx'] as const;
export type RailPresetId = (typeof RAIL_PRESET_IDS)[number];

type RailPresetFields = Pick<
  FabricInput,
  | 'tech' | 'nicModel' | 'nicsPerNode' | 'linkSpeedGbps' | 'leafModel' | 'spineModel'
  | 'planes' | 'blockingRatio' | 'nodeLeafMedium' | 'rail'
>;

const NVIDIA_RA = 'https://docs.nvidia.com';

export const RAIL_PRESETS: Readonly<
  Record<RailPresetId, { label: string; sourceUrl: string; fields: RailPresetFields }>
> = {
  'dgx-h100': {
    label: 'DGX H100/B200 SuperPOD',
    sourceUrl: `${NVIDIA_RA}/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/network-fabrics.html`,
    fields: {
      tech: 'infiniband', nicModel: 'CX7-OSFP', nicsPerNode: 8, linkSpeedGbps: 400,
      leafModel: 'QM9700', spineModel: 'QM9700', planes: 1, blockingRatio: 1,
      nodeLeafMedium: 'optics', rail: { suNodes: 32 },
    },
  },
  'dgx-gb200': {
    label: 'DGX GB200 SuperPOD',
    sourceUrl: `${NVIDIA_RA}/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest/network-fabrics.html`,
    fields: {
      tech: 'infiniband', nicModel: 'CX7-OSFP', nicsPerNode: 4, linkSpeedGbps: 400,
      leafModel: 'QM9700', spineModel: 'QM9700', planes: 1, blockingRatio: 1,
      // The model's SU is one rack; the RA's SU of 8 racks is one pod per rail.
      nodeLeafMedium: 'optics', rail: { suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 },
    },
  },
  'dgx-gb300': {
    label: 'DGX GB300 SuperPOD',
    sourceUrl: `${NVIDIA_RA}/pdf/dgx-spod-gb300-ra.pdf`,
    fields: {
      tech: 'infiniband', nicModel: 'CX8-C8180', nicsPerNode: 4, linkSpeedGbps: 800,
      leafModel: 'Q3400-RD', spineModel: 'Q3400-RD', planes: 1, blockingRatio: 1,
      nodeLeafMedium: 'optics', rail: { suNodes: 144 },
    },
  },
  'nvl72-gb300-spx': {
    label: 'NVL72 GB300 Spectrum-X',
    sourceUrl: `${NVIDIA_RA}/enterprise-reference-architectures/nvl72-ai-factory-with-gb300-nvl72-dual-plane-networking-architecture.pdf`,
    fields: {
      tech: 'ethernet', nicModel: 'CX8-C8180', nicsPerNode: 4, linkSpeedGbps: 400,
      leafModel: 'SN5600', spineModel: 'SN5600', planes: 2, blockingRatio: 1,
      nodeLeafMedium: 'optics', rail: { suNodes: 18, susPerRailLeaf: 2 },
    },
  },
};

export function applyRailPreset(f: FabricInput, id: RailPresetId): FabricInput {
  return { ...f, ...RAIL_PRESETS[id].fields };
}
