/**
 * HPC / AI cluster hardware catalog: Dell + NVIDIA fabric switches, NVIDIA + Broadcom NICs and cable reach.
 *
 * Transcribed from the machine summary in docs/reference/hpc-ai-hardware-catalog.md (section 5b);
 * `verified` is true only for rows the reference marks as confirmed (ADR-0028). A blank speed in the
 * reference is omitted (unsupported). Liquid-cooled and CPO models are not catalogued. Pure data, no side effects.
 */

import type {
  CableMedium,
  FabricTech,
  HPCNicSpec,
  HPCSwitchSpec,
  LaneGbps,
  LinkSpeedGbps,
} from './hpc-types';
import { LINK_SPEEDS } from './hpc-types';
import type { FabricInput } from '../schemas/hpc-input';

export const HPC_SWITCH_MODEL_IDS = [
  'QM9700',
  'QM9790',
  'Q3400-RA',
  'Q3400-RD',
  'SN5600',
  'SN5610',
  'Z9864F-ON',
  'Z9432F-ON',
  'SB7800',
  'QM8700',
  'QM8790',
  'SN2700',
  'SN3700',
  'SN4600C',
  'SN4700',
  'SN5400',
  'SN6600',
  'S5232F-ON',
  'Z9264F-ON',
  'Z9332F-ON',
  'Z9964F-ON',
] as const;
export type HPCSwitchModelId = (typeof HPC_SWITCH_MODEL_IDS)[number];

export const HPC_NIC_MODEL_IDS = [
  'CX7-OSFP',
  'CX8-C8180',
  'CX6-VPI-200',
  'CX6-VPI-200-2P',
  'CX6DX-100',
  'CX7-QSFP112',
  'CX7-2P-200',
  'CX8-C8240',
  'CX8-C8220',
  'CX9-C9180',
  'CX9-C9240',
  'BF3-B3140H',
  'BF3-B3220',
  'BF3-B3240',
  'P2100G',
  'P1200G',
  'P1400GD',
  'P2200G',
  'P1800GO',
] as const;
export type HPCNicModelId = (typeof HPC_NIC_MODEL_IDS)[number];

const SB7800 = 'https://network.nvidia.com/files/doc-2020/pb-sb7800.pdf';
// Manual PDF: https://docs.nvidia.com/networking/display/qm87xx-1u-hdr-200gb-s-infiniband-switch-systems-user-manual.pdf
const QM87 = 'https://networking-docs.nvidia.com/qm87xx/public-view';
const QM97 = 'https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications';
const XDR = 'https://networking-docs.nvidia.com/xdrswitcheshw/1.6/specifications';
// Q3400-RD: named only in the DGX GB300 SuperPOD RA; no NVIDIA hardware page found, geometry assumed equal to Q3400-RA.
const GB300_RA = 'https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf';
const SN2000 = 'https://networking-docs.nvidia.com/sn2000hw/latest/specifications';
const SN3000 = 'https://networking-docs.nvidia.com/sn3000hw/specifications';
const SN4000 = 'https://networking-docs.nvidia.com/sn4000hw/specifications';
const SN5000 = 'https://networking-docs.nvidia.com/sn5000hw/specifications';
const SN6000 = 'https://networking-docs.nvidia.com/sn6000hw/specifications';
// Dell Networking Quick Reference Guide, June 2026 v2.1 (Dell-authored, fetched from the CDW mirror).
const DELL_GUIDE =
  'https://webobjects2.cdw.com/is/content/CDW/cdw/on-domain-ca/brand/dell-technologies/july-2026/aug-2026-dell-networking-spec-sheet.pdf';
const Z9264 =
  'https://www.delltechnologies.com/asset/en-vn/products/networking/technical-support/dell-emc-networking-z9264-on-spec-sheet.pdf';
const Z9332 =
  'https://dl.dell.com/content/manual52104333-dell-emc-powerswitch-z9332f-on-installation-guide-march-2022.pdf';
const Z9864 =
  'https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/dell-powerswitch-z9864f-on-spec-sheet.pdf';

export const HPC_SWITCH_CATALOG: Readonly<Record<HPCSwitchModelId, HPCSwitchSpec>> = {
  SB7800: {
    modelId: 'SB7800', cage: 'QSFP28', vendor: 'nvidia', tech: 'infiniband', cages: 36,
    portsPerCage: { 100: 1 }, laneGbps: 25, uHeight: 1,
    internalSmMaxNodes: 2000, // reference says "2k": rounded to 2000
    verified: true, sourceUrl: SB7800,
  },
  QM8700: {
    modelId: 'QM8700', cage: 'QSFP56', vendor: 'nvidia', tech: 'infiniband', cages: 40,
    portsPerCage: { 200: 1, 100: 2 }, laneGbps: 50, uHeight: 1,
    internalSmMaxNodes: 2048, verified: true, sourceUrl: QM87,
  },
  QM8790: {
    modelId: 'QM8790', cage: 'QSFP56', vendor: 'nvidia', tech: 'infiniband', cages: 40,
    portsPerCage: { 200: 1, 100: 2 }, laneGbps: 50, uHeight: 1, verified: true, sourceUrl: QM87,
  },
  QM9700: {
    modelId: 'QM9700', cage: 'OSFP', vendor: 'nvidia', tech: 'infiniband', cages: 32,
    portsPerCage: { 400: 2, 200: 4 }, laneGbps: 100, uHeight: 1,
    internalSmMaxNodes: 2000, verified: true, sourceUrl: QM97,
  },
  QM9790: {
    modelId: 'QM9790', cage: 'OSFP', vendor: 'nvidia', tech: 'infiniband', cages: 32,
    portsPerCage: { 400: 2, 200: 4 }, laneGbps: 100, uHeight: 1, verified: true, sourceUrl: QM97,
  },
  'Q3400-RA': {
    modelId: 'Q3400-RA', cage: 'OSFP224', vendor: 'nvidia', tech: 'infiniband', cages: 72,
    portsPerCage: { 800: 2 }, laneGbps: 200, uHeight: 4, verified: true, sourceUrl: XDR,
  },
  'Q3400-RD': {
    modelId: 'Q3400-RD', cage: 'OSFP224', vendor: 'nvidia', tech: 'infiniband', cages: 72,
    portsPerCage: { 800: 2 }, laneGbps: 200, uHeight: 4, verified: false, sourceUrl: GB300_RA,
  },
  SN2700: {
    modelId: 'SN2700', cage: 'QSFP28', vendor: 'nvidia', tech: 'ethernet', cages: 32,
    portsPerCage: { 100: 1 }, laneGbps: 25, uHeight: 1, verified: true, sourceUrl: SN2000,
  },
  SN3700: {
    modelId: 'SN3700', cage: 'QSFP56', vendor: 'nvidia', tech: 'ethernet', cages: 32,
    portsPerCage: { 200: 1, 100: 1 }, laneGbps: 50, uHeight: 1, verified: true, sourceUrl: SN3000,
  },
  SN4600C: {
    modelId: 'SN4600C', cage: 'QSFP28', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 100: 1 }, laneGbps: 25, uHeight: 2, verified: true, sourceUrl: SN4000,
  },
  SN4700: {
    modelId: 'SN4700', cage: 'QSFP-DD', vendor: 'nvidia', tech: 'ethernet', cages: 32,
    portsPerCage: { 400: 1, 200: 2, 100: 4 }, laneGbps: 50, uHeight: 1, verified: true, sourceUrl: SN4000,
  },
  SN5400: {
    modelId: 'SN5400', cage: 'QSFP-DD', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 400: 1, 200: 2, 100: 4 }, laneGbps: 50, uHeight: 2, verified: true, sourceUrl: SN5000,
  },
  SN5600: {
    modelId: 'SN5600', cage: 'OSFP', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2, 200: 4, 100: 4 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: SN5000,
  },
  SN5610: {
    modelId: 'SN5610', cage: 'OSFP', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2, 200: 4, 100: 4 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: SN5000,
  },
  SN6600: {
    modelId: 'SN6600', cage: 'OSFP224', vendor: 'nvidia', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 2, 400: 4, 200: 8, 100: 8 }, laneGbps: 200, uHeight: 3, verified: true, sourceUrl: SN6000,
  },
  'S5232F-ON': {
    modelId: 'S5232F-ON', cage: 'QSFP28', vendor: 'dell', tech: 'ethernet', cages: 32,
    portsPerCage: { 100: 1 }, laneGbps: 25, uHeight: 1, verified: true, sourceUrl: DELL_GUIDE,
  },
  'Z9264F-ON': {
    modelId: 'Z9264F-ON', cage: 'QSFP28', vendor: 'dell', tech: 'ethernet', cages: 64,
    portsPerCage: { 100: 1 }, laneGbps: 25, uHeight: 2, verified: true, sourceUrl: Z9264,
  },
  'Z9332F-ON': {
    modelId: 'Z9332F-ON', cage: 'QSFP-DD', vendor: 'dell', tech: 'ethernet', cages: 32,
    portsPerCage: { 400: 1, 100: 4 }, laneGbps: 50, uHeight: 1, verified: true, sourceUrl: Z9332,
  },
  'Z9432F-ON': {
    modelId: 'Z9432F-ON', cage: 'QSFP-DD', vendor: 'dell', tech: 'ethernet', cages: 32,
    portsPerCage: { 400: 1, 200: 2, 100: 4 }, laneGbps: 50, uHeight: 1, verified: true, sourceUrl: DELL_GUIDE,
  },
  // 100G is blank in the reference (Dell lists 320 ports total): unsupported here.
  'Z9864F-ON': {
    modelId: 'Z9864F-ON', cage: 'OSFP', vendor: 'dell', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 1, 400: 2, 200: 4 }, laneGbps: 100, uHeight: 2, verified: true, sourceUrl: Z9864,
  },
  // 1.6T cage capacity is not a link speed (ADR-0028): sized at 800G and below.
  'Z9964F-ON': {
    modelId: 'Z9964F-ON', cage: 'OSFP224', vendor: 'dell', tech: 'ethernet', cages: 64,
    portsPerCage: { 800: 2, 400: 4, 200: 8, 100: 8 }, laneGbps: 200, uHeight: 3, verified: true, sourceUrl: DELL_GUIDE,
  },
};

const CX6 = 'https://networking-docs.nvidia.com/connectx6vpihw/introduction';
const CX6DX = 'https://pnypartners.com/wp-content/uploads/NVIDIA-Networking-DPU-and-ConnectX-6-SmartNIC-Linecard.pdf';
const CX7 = 'https://networking-docs.nvidia.com/connectx7hw/Introduction';
const CX8 = 'https://docs.nvidia.com/networking/display/nvidia-connectx-8-supernic-user-manual.pdf';
const CX9 = 'https://networking-docs.nvidia.com/connectx9hw/Port+Configurations';
const BF3 = 'https://networking-docs.nvidia.com/bf3dpu/specifications';
const THOR = 'https://docs.broadcom.com/doc/NetXtreme-E-PCIENIC-SG';
const THOR_ULTRA = 'https://docs.broadcom.com/doc/57708-PB';

const m = (speedGbps: LinkSpeedGbps, linksPerCage: number) => ({ speedGbps, linksPerCage });
const nic = (
  spec: Omit<HPCNicSpec, 'vendor' | 'verified'> & Partial<Pick<HPCNicSpec, 'vendor' | 'verified'>>,
): HPCNicSpec => ({ vendor: 'nvidia', verified: true, ...spec });

export const HPC_NIC_CATALOG: Readonly<Record<HPCNicModelId, HPCNicSpec>> = {
  'CX7-OSFP': nic({
    modelId: 'CX7-OSFP', cage: 'OSFP', cages: 1, sourceUrl: CX7,
    modes: { infiniband: [m(400, 1), m(200, 1)], ethernet: [m(400, 1), m(200, 1)] },
  }),
  'CX8-C8180': nic({
    modelId: 'CX8-C8180', cage: 'OSFP', cages: 1, sourceUrl: CX8,
    modes: { infiniband: [m(800, 1), m(400, 2)], ethernet: [m(400, 2), m(200, 4), m(100, 8)] },
  }),
  'CX6-VPI-200': nic({
    modelId: 'CX6-VPI-200', cage: 'QSFP56', cages: 1, sourceUrl: CX6,
    modes: { infiniband: [m(200, 1), m(100, 1)], ethernet: [m(200, 1), m(100, 1)] },
  }),
  'CX6-VPI-200-2P': nic({
    modelId: 'CX6-VPI-200-2P', cage: 'QSFP56', cages: 2, sourceUrl: CX6,
    modes: { infiniband: [m(200, 1), m(100, 1)], ethernet: [m(200, 1), m(100, 1)] },
  }),
  'CX6DX-100': nic({
    modelId: 'CX6DX-100', cage: 'QSFP56', cages: 2, verified: false, sourceUrl: CX6DX,
    modes: { ethernet: [m(100, 1)] },
  }),
  'CX7-QSFP112': nic({
    modelId: 'CX7-QSFP112', cage: 'QSFP112', cages: 1, sourceUrl: CX7,
    modes: { infiniband: [m(400, 1)], ethernet: [m(400, 1)] },
  }),
  'CX7-2P-200': nic({
    modelId: 'CX7-2P-200', cage: 'QSFP112', cages: 2, sourceUrl: CX7,
    modes: { infiniband: [m(200, 1)], ethernet: [m(200, 1)] },
  }),
  'CX8-C8240': nic({
    modelId: 'CX8-C8240', cage: 'QSFP112', cages: 2, sourceUrl: CX8,
    modes: { infiniband: [m(400, 1)], ethernet: [m(400, 1), m(100, 4)] },
  }),
  'CX8-C8220': nic({
    modelId: 'CX8-C8220', cage: 'QSFP112', cages: 2, sourceUrl: CX8,
    modes: { infiniband: [m(200, 1)], ethernet: [m(200, 1)] },
  }),
  'CX9-C9180': nic({
    modelId: 'CX9-C9180', cage: 'OSFP224', cages: 1, sourceUrl: CX9,
    modes: {
      infiniband: [m(800, 1), m(400, 2)],
      ethernet: [m(800, 1), m(400, 2), m(200, 4), m(100, 8)],
    },
  }),
  'CX9-C9240': nic({
    modelId: 'CX9-C9240', cage: 'QSFP112', cages: 2, sourceUrl: CX9,
    modes: { infiniband: [m(400, 1)], ethernet: [m(400, 1), m(200, 1), m(100, 4)] },
  }),
  'BF3-B3140H': nic({
    modelId: 'BF3-B3140H', cage: 'QSFP112', cages: 1, sourceUrl: BF3,
    modes: { infiniband: [m(400, 1), m(200, 1), m(100, 1)], ethernet: [m(400, 1), m(200, 1), m(100, 1)] },
  }),
  'BF3-B3220': nic({
    modelId: 'BF3-B3220', cage: 'QSFP112', cages: 2, sourceUrl: BF3,
    modes: { infiniband: [m(200, 1), m(100, 1)], ethernet: [m(200, 1), m(100, 1)] },
  }),
  'BF3-B3240': nic({
    modelId: 'BF3-B3240', cage: 'QSFP112', cages: 2, sourceUrl: BF3,
    modes: { infiniband: [m(400, 1), m(200, 1), m(100, 1)], ethernet: [m(400, 1), m(200, 1), m(100, 1)] },
  }),
  P2100G: nic({
    modelId: 'P2100G', cage: 'QSFP56', vendor: 'broadcom', cages: 2, sourceUrl: THOR,
    modes: { ethernet: [m(100, 1)] },
  }),
  P1200G: nic({
    modelId: 'P1200G', cage: 'QSFP56', vendor: 'broadcom', cages: 1, sourceUrl: THOR,
    modes: { ethernet: [m(200, 1)] },
  }),
  P1400GD: nic({
    modelId: 'P1400GD', cage: 'QSFP-DD', vendor: 'broadcom', cages: 1, sourceUrl: THOR,
    modes: { ethernet: [m(400, 1), m(200, 1), m(100, 1)] },
  }),
  P2200G: nic({
    modelId: 'P2200G', cage: 'QSFP112', vendor: 'broadcom', cages: 2, sourceUrl: THOR,
    modes: { ethernet: [m(200, 1), m(100, 1)] },
  }),
  P1800GO: nic({
    modelId: 'P1800GO', cage: 'OSFP', vendor: 'broadcom', cages: 1, sourceUrl: THOR_ULTRA,
    modes: { ethernet: [m(800, 1), m(400, 1), m(200, 1), m(100, 1)] },
  }),
};

/** Max cable reach in metres by lane speed and medium. */
export const HPC_REACH_M: Record<LaneGbps, Record<CableMedium, number>> = {
  25: { dac: 5, 'active-copper': 5, aoc: 100, optics: 500 },
  50: { dac: 2, 'active-copper': 5, aoc: 30, optics: 500 },
  100: { dac: 2, 'active-copper': 5, aoc: 30, optics: 500 },
  200: {
    dac: 0.7,
    'active-copper': 3,
    aoc: 30,
    optics: 500,
  },
};

/**
 * Reach cells the reference marks unverified (docs/reference/connectors-optics-cables.md), keyed `medium@lane`.
 * Active copper at 25G is not listed by NVIDIA; the value is a placeholder.
 * Optics at 25G lanes: reach depends on the optic type (SR4 100 m vs DR 500 m).
 */
export const HPC_REACH_UNVERIFIED: ReadonlySet<string> = new Set([
  'dac@50', 'dac@100', 'active-copper@25', 'active-copper@50', 'aoc@200', 'optics@25',
]);

/** Logical ports a switch exposes at a given link speed (0 when unsupported). */
export function logicalPorts(spec: HPCSwitchSpec, speed: LinkSpeedGbps): number {
  return spec.cages * (spec.portsPerCage[speed] ?? 0);
}

/** Switch models of a fabric technology, in catalog order (unverified ones included). */
export function switchModelsFor(tech: FabricTech): HPCSwitchModelId[] {
  return HPC_SWITCH_MODEL_IDS.filter((id) => HPC_SWITCH_CATALOG[id].tech === tech);
}

/** NIC models that can run a fabric technology, in catalog order (Broadcom has no InfiniBand mode). */
export function nicModelsFor(tech: FabricTech): HPCNicModelId[] {
  return HPC_NIC_MODEL_IDS.filter((id) => HPC_NIC_CATALOG[id].modes[tech] !== undefined);
}

/** Link speeds the NIC, leaf and spine all support, fastest first (empty when none). */
export function speedsFor(f: FabricInput): LinkSpeedGbps[] {
  const nicSpeeds = HPC_NIC_CATALOG[f.nicModel].modes[f.tech]?.map((mode) => mode.speedGbps) ?? [];
  return [...LINK_SPEEDS]
    .reverse()
    .filter(
      (s) =>
        nicSpeeds.includes(s) &&
        logicalPorts(HPC_SWITCH_CATALOG[f.leafModel], s) > 0 &&
        logicalPorts(HPC_SWITCH_CATALOG[f.spineModel], s) > 0,
    );
}

/**
 * Make a fabric self-consistent after a change: NIC and leaf/spine that match the tech
 * (kept when they already do, else the first of the tech), then a link speed all three support
 * (kept when valid, else the fastest common one; unchanged when none exists so the engine reports it).
 */
export function normalizeFabric(f: FabricInput): FabricInput {
  const keep = <T extends string>(current: T, ok: (id: T) => boolean, options: readonly T[]): T =>
    ok(current) ? current : (options[0] ?? current);
  const sw = switchModelsFor(f.tech);
  const aligned: FabricInput = {
    ...f,
    nicModel: keep(f.nicModel, (id) => HPC_NIC_CATALOG[id].modes[f.tech] !== undefined, nicModelsFor(f.tech)),
    leafModel: keep(f.leafModel, (id) => HPC_SWITCH_CATALOG[id].tech === f.tech, sw),
    spineModel: keep(f.spineModel, (id) => HPC_SWITCH_CATALOG[id].tech === f.tech, sw),
  };
  const cages = HPC_NIC_CATALOG[aligned.nicModel].cages;
  const cabled = cages > 1 && aligned.cabledCagesPerNic !== undefined ? Math.min(aligned.cabledCagesPerNic, cages) : undefined;
  const sized: FabricInput = { ...aligned, cabledCagesPerNic: cabled, dragonfly: aligned.tech === 'infiniband' ? aligned.dragonfly : undefined };
  const speeds = speedsFor(sized);
  return speeds.includes(sized.linkSpeedGbps) ? sized : { ...sized, linkSpeedGbps: speeds[0] ?? sized.linkSpeedGbps };
}
