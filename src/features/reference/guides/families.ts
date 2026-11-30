import type { Role } from '@/components/ui/kpi-tile'
import { ROLE_OF } from '@/lib/roleStyle'
import { CABLE_CATALOG } from '@/domain/catalog/cables'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { FC_OPTICS_CATALOG, FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import { HPC_NIC_CATALOG, HPC_REACH_M, HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import type { FCOpticsSpec, FCSwitchSpec } from '@/domain/catalog/fc-types'
import type { SwitchSpec } from '@/domain/catalog/types'
import { RAIL_PRESETS } from '@/domain/catalog/hpc-rail-presets'

/** Distances from 1000 m up read as km, so "10000 m" shows as "10 km". */
export const fmtDistance = (m: number) => (m >= 1000 ? `${m / 1000} km` : `${m} m`)

export type Figure = { labelKey: string; value: string }
/** `figures` are the 2-4 key figures shown on a card; `more` completes the spec-table row. */
export type FamilyEntry = { id: string; tone: Role; figures: Figure[]; more?: Figure[] }
export type FamilyKind = 'models' | 'specs' | 'reach'
export type Family = { kind: FamilyKind; entries: () => FamilyEntry[] }

const g = (k: string) => `reference.guide.${k}`
const fig = (k: string, value: string | number): Figure => ({ labelKey: g(k), value: String(value) })
// Raw (untranslated) labels such as "25G" go through t() with defaultValue.
const raw = (labelKey: string, value: string | number): Figure => ({ labelKey, value: String(value) })

const ETH = Object.values(SWITCH_CATALOG) as readonly SwitchSpec[]
const FC = Object.values(FC_SWITCH_CATALOG) as readonly FCSwitchSpec[]

const ethEntry = (s: SwitchSpec): FamilyEntry => ({
  id: s.modelId,
  tone: ROLE_OF[s.role] ?? 'leaf',
  figures: [
    fig(s.uplinkPorts > 0 ? 'downlink' : 'ports', `${s.downlinkPorts}×${s.downlinkSpeedGbE}G`),
    ...(s.uplinkPorts > 0 ? [fig('uplink', `${s.uplinkPorts}×${s.uplinkSpeedGbE}G`)] : []),
    fig('height', `${s.uHeight ?? 1}U`),
    fig('power', `${s.maxPowerW} W`),
  ],
  more: [
    ...(s.switchingCapacityTbps ? [fig('capacity', `${s.switchingCapacityTbps} Tbps`)] : []),
    ...(s.typicalPowerW ? [fig('typicalPower', `${s.typicalPowerW} W`)] : []),
    ...(s.tier ? [fig('tier', s.tier.join(', '))] : []),
  ],
})

const fcEntry = (s: FCSwitchSpec): FamilyEntry => ({
  id: s.modelId,
  tone: s.role === 'director' ? 'fcb' : 'fc',
  figures: [
    fig('ports', `${s.totalPorts}×${s.speedGbps}G`),
    fig('basePorts', s.basePorts),
    fig('height', `${s.uHeight}U`),
    fig('power', `${s.maxPowerW} W`),
  ],
  more: [...(s.podLicenseUnit ? [fig('podUnit', s.podLicenseUnit)] : []), fig('islPorts', s.maxIslPorts)],
})

const hpcSwitches = (tech: 'infiniband' | 'ethernet'): FamilyEntry[] =>
  Object.values(HPC_SWITCH_CATALOG)
    .filter((s) => s.tech === tech)
    .map((s) => ({
      id: s.modelId,
      tone: tech === 'infiniband' ? 'spine' : 'leaf',
      figures: [
        fig('cages', `${s.cages}×${s.cage}`),
        fig('speeds', Object.keys(s.portsPerCage).map((k) => `${k}G`).reverse().join(' / ')),
        fig('height', `${s.uHeight}U`),
        fig('vendor', s.vendor),
      ],
    }))

const nics = (): FamilyEntry[] =>
  Object.values(HPC_NIC_CATALOG).map((n) => ({
    id: n.modelId,
    tone: 'server',
    figures: [
      fig('cages', `${n.cages}×${n.cage}`),
      fig('vendor', n.vendor),
      fig('modes', Object.entries(n.modes).map(([t, ms]) => `${t === 'infiniband' ? 'IB' : 'ETH'} ${ms.map((m) => `${m.speedGbps}G`).join('/')}`).join(', ')),
    ],
  }))

const railPresets = (): FamilyEntry[] =>
  Object.values(RAIL_PRESETS).map(({ label, fields: f }) => ({
    id: label,
    tone: 'spine',
    figures: [
      fig('speed', `${f.linkSpeedGbps}G`),
      fig('planes', f.planes ?? 1),
      fig('switchModels', f.leafModel === f.spineModel ? f.leafModel : `${f.leafModel} / ${f.spineModel}`),
    ],
    more: [fig('nicsPerNode', f.nicsPerNode), fig('nodeLeafMedium', f.nodeLeafMedium)],
  }))

const reachEthernet = (): FamilyEntry[] =>
  Object.entries(CABLE_CATALOG).map(([id, c]) => ({
    id,
    tone: 'cable',
    figures: c.speedGbE.map((sp) => raw(`${sp}G`, fmtDistance(('maxDistanceBySpeed' in c ? (c.maxDistanceBySpeed as Record<number, number>)[sp] : undefined) ?? c.maxDistanceM))),
  }))

const reachFc = (): FamilyEntry[] =>
  (Object.entries(FC_OPTICS_CATALOG) as [string, FCOpticsSpec][]).map(([id, o]) => ({
    id,
    tone: 'cable',
    figures: [fig('speed', `${o.speedGbps}G`), fig('formFactor', o.formFactor), fig('wavelength', `${o.wavelengthNm} nm`), fig('reach', fmtDistance(o.maxDistanceM))],
  }))

const reachHpc = (): FamilyEntry[] => {
  const lanes = Object.keys(HPC_REACH_M) as unknown as (keyof typeof HPC_REACH_M)[]
  return (Object.keys(HPC_REACH_M[lanes[0]]) as (keyof (typeof HPC_REACH_M)[25])[]).map((medium) => ({
    id: medium,
    tone: 'cable',
    figures: lanes.map((l) => raw(`${l}G`, fmtDistance(HPC_REACH_M[l][medium]))),
  }))
}

/**
 * Directive families. A `models` family also serves `specs` (same entries, table instead of cards).
 * Selection is by catalog fields (role, tier, tech, formFactor), never by model list.
 */
export const FAMILIES: Record<string, Family> = {
  'ethernet-leaf': { kind: 'models', entries: () => ETH.filter((s) => s.role === 'leaf').map(ethEntry) },
  'ethernet-spine': { kind: 'models', entries: () => ETH.filter((s) => s.role === 'spine').map(ethEntry) },
  'ethernet-oob': { kind: 'models', entries: () => ETH.filter((s) => s.role === 'oob').map(ethEntry) },
  'ethernet-3tier': { kind: 'models', entries: () => ETH.filter((s) => s.tier).map(ethEntry) },
  'ethernet-all': { kind: 'specs', entries: () => ETH.map(ethEntry) },
  'fc-switches': { kind: 'models', entries: () => FC.filter((s) => s.formFactor === 'fixed').map(fcEntry) },
  'fc-directors': { kind: 'models', entries: () => FC.filter((s) => s.formFactor === 'director').map(fcEntry) },
  'fc-all': { kind: 'specs', entries: () => FC.map(fcEntry) },
  'hpc-ib-switches': { kind: 'models', entries: () => hpcSwitches('infiniband') },
  'hpc-eth-switches': { kind: 'models', entries: () => hpcSwitches('ethernet') },
  'hpc-nics': { kind: 'models', entries: nics },
  'hpc-rail-presets': { kind: 'specs', entries: railPresets },
  ethernet: { kind: 'reach', entries: reachEthernet },
  fc: { kind: 'reach', entries: reachFc },
  hpc: { kind: 'reach', entries: reachHpc },
}
