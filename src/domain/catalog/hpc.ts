/**
 * HPC / AI cluster hardware catalog: Dell + NVIDIA fabric switches, NICs and cable reach.
 *
 * Values come from docs/reference/hpc-ai-hardware-catalog.md; `verified` is true only
 * for rows the reference marks as confirmed. Pure data, no side effects.
 */

import { HPCSwitchSpecSchema } from '../schemas/catalog';
import type {
  CableMedium,
  FabricTech,
  HPCNicSpec,
  HPCSwitchSpec,
  LaneGbps,
  LinkSpeedGbps,
} from './hpc-types';
import { mergeValidated } from './loader';

export const HPC_SWITCH_MODEL_IDS = [
  'QM9700',
  'QM9790',
  'Q3400-RA',
  'SN5600',
  'SN5610',
  'Z9864F-ON',
  'Z9432F-ON',
] as const;
export type HPCSwitchModelId = (typeof HPC_SWITCH_MODEL_IDS)[number];

export const HPC_NIC_MODEL_IDS = ['CX7-OSFP', 'CX8-C8180'] as const;
export type HPCNicModelId = (typeof HPC_NIC_MODEL_IDS)[number];

const QM97 = 'https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications';
const XDR = 'https://networking-docs.nvidia.com/xdrswitcheshw/1.6/specifications';
const SN5000 = 'https://docs.nvidia.com/networking/display/sn5000/specifications';
const Z9864 =
  'https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/dell-powerswitch-z9864f-on-spec-sheet.pdf';
// Z9432F-ON has no spec sheet in the reference; only the SONiC platform matrix lists it.
const SONIC_MATRIX =
  'https://www.delltechnologies.com/assetlink/doc/en-us/enterprise-sonic-features-and-supported-platforms-matrix-en-dl1lmfv-original.pdf';

export const HPC_SWITCH_CATALOG: Readonly<Record<HPCSwitchModelId, HPCSwitchSpec>> = {
  QM9700: {
    modelId: 'QM9700', vendor: 'nvidia', tech: 'infiniband', cages: 32,
    portsPerCage: { 400: 2 }, laneGbps: 100, uHeight: 1,
    internalSmMaxNodes: 2000, verified: true, sourceUrl: QM97,
  },
  QM9790: {
    modelId: 'QM9790', vendor: 'nvidia', tech: 'infiniband', cages: 32,
    portsPerCage: { 400: 2 }, laneGbps: 100, uHeight: 1, verified: true, sourceUrl: QM97,
  },
  'Q3400-RA': {
    modelId: 'Q3400-RA', vendor: 'nvidia', tech: 'infiniband', cages: 72,
    portsPerCage: { 800: 2 }, laneGbps: 200, uHeight: 4, verified: true, sourceUrl: XDR,
  },
  SN5600: {
    modelId: 'SN5600', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: SN5000,
  },
  SN5610: {
    modelId: 'SN5610', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: SN5000,
  },
  'Z9864F-ON': {
    modelId: 'Z9864F-ON', vendor: 'dell', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: Z9864,
  },
  'Z9432F-ON': {
    modelId: 'Z9432F-ON', vendor: 'dell', tech: 'ethernet', cages: 32,
    portsPerCage: { 400: 1 }, laneGbps: 50, uHeight: 1, verified: false, sourceUrl: SONIC_MATRIX,
  },
};

const CX7 = 'https://docs.nvidia.com/networking/display/connectx7vpi/Supported+Interfaces';
const CX8 = 'https://docs.nvidia.com/networking/display/nvidia-connectx-8-supernic-user-manual.pdf';

export const HPC_NIC_CATALOG: Readonly<Record<HPCNicModelId, HPCNicSpec>> = {
  'CX7-OSFP': {
    modelId: 'CX7-OSFP', cages: 1,
    modes: {
      infiniband: { speedGbps: 400, linksPerCage: 1 },
      ethernet: { speedGbps: 400, linksPerCage: 1 },
    },
    verified: true, sourceUrl: CX7,
  },
  'CX8-C8180': {
    modelId: 'CX8-C8180', cages: 1,
    modes: {
      infiniband: { speedGbps: 800, linksPerCage: 1 },
      ethernet: { speedGbps: 400, linksPerCage: 2 },
    },
    verified: true, sourceUrl: CX8,
  },
};

/** Max cable reach in metres by lane speed and medium. */
export const HPC_REACH_M: Record<LaneGbps, Record<CableMedium, number>> = {
  50: { dac: 3, 'active-copper': 5, aoc: 30, optics: 500 },
  100: { dac: 2, 'active-copper': 5, aoc: 30, optics: 500 },
  200: {
    dac: 0.7,
    'active-copper': 3,
    aoc: 30,
    optics: 500,
  },
};

/** Reach cells the reference marks ⚠️ or "verify" (docs/reference/connectors-optics-cables.md), keyed `medium@lane`. */
export const HPC_REACH_UNVERIFIED: ReadonlySet<string> = new Set([
  'dac@50', 'dac@100', 'active-copper@50', 'aoc@200', 'optics@200',
]);

/** Logical ports a switch exposes at a given link speed (0 when unsupported). */
export function logicalPorts(spec: HPCSwitchSpec, speed: LinkSpeedGbps): number {
  return spec.cages * (spec.portsPerCage[speed] ?? 0);
}

/** Merges a validated JSON override into the HPC switch catalog (ADR-0012 parity). */
export function mergeHPCSwitchCatalog(overrideJson?: string): Record<string, HPCSwitchSpec> {
  return mergeValidated<HPCSwitchSpec>(HPC_SWITCH_CATALOG, overrideJson, HPCSwitchSpecSchema);
}

/** Switch models of a fabric technology, in catalog order (unverified ones included). */
export function switchModelsFor(tech: FabricTech): HPCSwitchModelId[] {
  return HPC_SWITCH_MODEL_IDS.filter((id) => HPC_SWITCH_CATALOG[id].tech === tech);
}
