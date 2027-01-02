import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { CABLE_CATALOG } from '@/domain/catalog/cables'
import { dacLimitM } from '@/domain/engine/cable-length'
import { FC_OPTICS_CATALOG, FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import { HPC_NIC_CATALOG, HPC_REACH_M, HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import type { CableMedium, LaneGbps } from '@/domain/catalog/hpc-types'
import { hostStorageCables } from '@/domain/engine/fc-links'
import type { NetworkBOM } from '@/domain/schemas/bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'
import type { ConvergedBOM } from '@/domain/schemas/converged-bom'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'

/**
 * One line of the PDF connectivity table. `link` and `reason.key` are i18n keys under `connectivity.`;
 * `ports` and `medium` are part names and stay untranslated. `fabric` labels HPC rows.
 */
export type ConnectivityRow = {
  link: string
  fabric?: 'compute' | 'storage' | 'frontend'
  count: number
  ports: string
  speedGbps: number
  medium: string
  distanceM: number | null
  reachM: number
  reason: { key: string; values: Record<string, string | number> }
}

/** Reach figures in metres, from docs/reference/ethernet-hardware-catalog.md and fc-hardware-catalog.md (transceiver guide). */
const REACH_M = {
  /** [short reach on OM4, long reach on OS2] per speed; 400G has one optic (DR4 on OS2) */
  fiber: { 25: [100, 10000], 100: [100, 10000], 400: [500, 500] } as Record<number, [number, number]>,
  lwl: 10000,
  oob: 100,
  vlt: 1,
}

const FIBER_NAME: Record<number, [string, string]> = {
  25: ['25G SR, OM4, LC duplex', '25G LR, OS2, LC duplex'],
  100: ['100G SR4, OM4, MPO-12', '100G LR4, OS2, LC duplex'],
  400: ['400G DR4, OS2, MPO-12', '400G DR4, OS2, MPO-12'],
}

const PORT_BY_SPEED: Record<number, string> = { 25: 'SFP28', 100: 'QSFP28', 400: 'QSFP56-DD' }

type EthInput = { cableType: 'DAC' | 'AOC' | 'fiber' }

/** The variant rule for one Ethernet link: part names, reach and reason from cable type, speed and distance. */
function ethLink(link: string, count: number, speed: number, input: EthInput, distanceM: number): ConnectivityRow {
  const base = { link, count, ports: PORT_BY_SPEED[speed] ?? `${speed}G`, speedGbps: speed, distanceM }
  // Same limit as the engine's DAC_DISTANCE_ADVISORY, so a row never contradicts the advisory
  const copperM = dacLimitM(speed)
  if (input.cableType === 'DAC') {
    const within = distanceM <= copperM
    return { ...base, medium: 'Passive DAC', reachM: copperM, reason: within
      ? { key: 'withinCopper', values: { distance: distanceM, reach: copperM, speed } }
      : { key: 'beyondReach', values: { distance: distanceM, reach: copperM, medium: 'Passive DAC' } } }
  }
  if (input.cableType === 'AOC') {
    const reachM = (CABLE_CATALOG.AOC.maxDistanceBySpeed as Record<number, number>)[speed] ?? CABLE_CATALOG.AOC.maxDistanceM
    return { ...base, medium: 'AOC', reachM, reason: distanceM <= reachM
      ? { key: 'aocChosen', values: { reach: reachM } }
      : { key: 'beyondReach', values: { distance: distanceM, reach: reachM, medium: 'AOC' } } }
  }
  const [srM, lrM] = REACH_M.fiber[speed] ?? [100, 10000]
  const [srName, lrName] = FIBER_NAME[speed] ?? [`${speed}G SR`, `${speed}G LR`]
  const short = distanceM <= srM
  const medium = short ? srName : lrName
  const reachM = short ? srM : lrM
  return { ...base, medium, reachM, reason: distanceM > reachM
    ? { key: 'beyondReach', values: { distance: distanceM, reach: reachM, medium } }
    : distanceM > copperM
      ? { key: 'opticsBeyondCopper', values: { distance: distanceM, reach: copperM } }
      : { key: 'opticsChosen', values: { variant: medium, reach: reachM } } }
}

const vltRow = (count: number, distanceM: number): ConnectivityRow => ({
  link: 'vlt', count, ports: 'QSFP28-DD', speedGbps: 200, medium: 'QSFP28-DD passive DAC',
  distanceM, reachM: REACH_M.vlt, reason: { key: 'vlt', values: {} },
})

const oobRow = (count: number): ConnectivityRow => ({
  link: 'oob', count, ports: 'RJ45', speedGbps: 1, medium: '1G RJ45, Cat6',
  distanceM: null, reachM: REACH_M.oob, reason: { key: 'rj45', values: {} },
})

type EthSpeeds = { downlinkSpeedGbE: number; uplinkSpeedGbE?: number }
const uplinkOf = (m: keyof typeof SWITCH_CATALOG): number => {
  const s: EthSpeeds = SWITCH_CATALOG[m]
  return s.uplinkSpeedGbE ?? s.downlinkSpeedGbE
}

const borderRow = (count: number, i: EthInput & { borderLeafModel: NetworkBOM['input']['borderLeafModel'] }, distanceM: number) =>
  ethLink('borderLeaf', count, i.borderLeafModel === 'none' ? 100 : uplinkOf(i.borderLeafModel), i, distanceM)

const present = (rows: ConnectivityRow[]) => rows.filter((r) => r.count > 0)

export function ethernetConnectivityRows(bom: NetworkBOM): ConnectivityRow[] {
  const i = bom.input
  const leaf = SWITCH_CATALOG[i.leafModel]
  const s = bom.cableSchedule
  return present([
    ethLink('serverLeaf', bom.serverLeafCables, leaf.downlinkSpeedGbE, i, s?.serverLeafSkuM ?? bom.recommendedCableLengthM),
    ethLink('leafSpine', bom.leafSpineCables, uplinkOf(i.leafModel), i, s?.leafSpineSkuM ?? bom.recommendedCableLengthM),
    borderRow(bom.borderLeafCables, i, s?.leafSpineSkuM ?? bom.recommendedCableLengthM),
    vltRow(bom.vltCables, s?.vltSkuM ?? 1),
    oobRow(bom.serverOobCables),
  ])
}

export function threeTierConnectivityRows(bom: ThreeTierBOM): ConnectivityRow[] {
  const i = bom.input
  const access = SWITCH_CATALOG[i.accessModel]
  const s = bom.cableSchedule
  const m = bom.recommendedCableLengthM
  return present([
    ethLink('serverLeaf', bom.serverAccessCables, access.downlinkSpeedGbE, i, s?.serverAccessSkuM ?? m),
    ethLink('accessAgg', bom.accessAggrCables, uplinkOf(i.accessModel), i, s?.accessAggregationSkuM ?? m),
    ethLink('aggCore', bom.aggrCoreCables, uplinkOf(i.aggregationModel), i, s?.aggregationCoreSkuM ?? m),
    borderRow(bom.borderLeafCables, i, s?.accessAggregationSkuM ?? m),
    vltRow(bom.vltCables, 1),
    oobRow(bom.serverOobCables),
  ])
}

/** FC hosts carry no distance input; ISL uses the engine's fixed cable length. */
export function fcConnectivityRows(bom: FCNetworkBOM): ConnectivityRow[] {
  const speed = FC_SWITCH_CATALOG[bom.input.fcSwitchModel].speedGbps
  const optic = Object.values(FC_OPTICS_CATALOG).find((o) => o.speedGbps === speed)
  const fcRow = (link: string, count: number, distanceM: number | null): ConnectivityRow => {
    const swlM = optic?.maxDistanceM ?? 100
    const short = distanceM === null || distanceM <= swlM
    const variant = short ? `${speed}G SWL, OM4, LC duplex` : `${speed}G LWL, OS2, LC duplex`
    const reachM = short ? swlM : REACH_M.lwl
    return {
      link, count, ports: optic?.formFactor ?? 'SFP+', speedGbps: speed, medium: variant, distanceM, reachM,
      reason: distanceM !== null && distanceM > reachM
        ? { key: 'beyondReach', values: { distance: distanceM, reach: reachM, medium: variant } }
        : { key: 'fcOptic', values: { variant, reach: reachM } },
    }
  }
  return present([
    fcRow('fcHost', hostStorageCables(bom), null),
    fcRow('fcIsl', bom.islCables, bom.islCableLengthSkuM ?? null),
  ])
}

export function convergedConnectivityRows(bom: ConvergedBOM): ConnectivityRow[] {
  return [
    ...(bom.ethernetBom ? ethernetConnectivityRows(bom.ethernetBom) : []),
    ...(bom.threeTierBom ? threeTierConnectivityRows(bom.threeTierBom) : []),
    ...(bom.fcBom ? fcConnectivityRows(bom.fcBom) : []),
  ]
}

const MEDIUM_LABEL: Record<CableMedium, string> = {
  dac: 'Passive DAC', 'active-copper': 'Active copper', aoc: 'AOC', optics: 'Optics',
}
/**
 * Optic variant behind HPC_REACH_M's 500 m optics reach, per link speed (docs/reference/connectors-optics-cables.md:
 * single-mode DR on MPO-12/APC from 400G; 100G DR and 200G FR4 on duplex LC).
 */
const HPC_OPTIC: Record<number, string> = {
  100: '100G DR, OS2, LC duplex',
  200: '200G FR4, OS2, LC duplex',
  400: '400G DR4, OS2, MPO-12/APC',
  800: '800G 2xDR4, OS2, 2x MPO-12/APC',
}
const hpcMedium = (medium: CableMedium, speedGbps: number): string =>
  medium === 'optics' ? (HPC_OPTIC[speedGbps] ?? `${speedGbps}G single-mode optic, OS2`) : `${speedGbps}G ${MEDIUM_LABEL[medium]}`

const TIER_LINK = { 'node-leaf': 'nodeLeaf', 'leaf-upper': 'leafUpper', 'aggregation-spine': 'aggSpine', global: 'global' } as const

export function hpcConnectivityRows(bom: HPCBOM): ConnectivityRow[] {
  const fabrics = [bom.compute, bom.storage].flatMap((f) => (f ? [f] : []))
  const fabricRows = fabrics.flatMap((f) => {
    const fin = bom.input[f.fabric]
    const leaf = HPC_SWITCH_CATALOG[f.leafModel]
    const spine = HPC_SWITCH_CATALOG[f.spineModel]
    const nicCage = fin ? HPC_NIC_CATALOG[fin.nicModel].cage : leaf.cage
    return f.toOrder.cabling.filter((t) => t.links > 0).map((t): ConnectivityRow => {
      const ends: Record<typeof t.tier, [string, string, LaneGbps]> = {
        'node-leaf': [nicCage, leaf.cage, leaf.laneGbps],
        'leaf-upper': [leaf.cage, spine.cage, leaf.laneGbps],
        'aggregation-spine': [spine.cage, spine.cage, spine.laneGbps],
        global: [spine.cage, spine.cage, spine.laneGbps],
      }
      const [from, to, lane] = ends[t.tier]
      const distanceM = t.tier === 'node-leaf' ? bom.input.nodeLeafDistanceM : bom.input.switchDistanceM
      const reachM = HPC_REACH_M[lane][t.medium]
      const medium = hpcMedium(t.medium, f.speedGbps)
      const reason: ConnectivityRow['reason'] = distanceM > reachM
        ? { key: 'beyondReach', values: { distance: distanceM, reach: reachM, medium } }
        : t.medium === 'aoc' ? { key: 'aocChosen', values: { reach: reachM } }
        : t.medium === 'optics' ? { key: 'opticsChosen', values: { variant: medium, reach: reachM } }
        : { key: 'withinCopper', values: { distance: distanceM, reach: reachM, speed: f.speedGbps } }
      return {
        link: TIER_LINK[t.tier], fabric: f.fabric, count: t.links, ports: `${from} / ${to}`,
        speedGbps: f.speedGbps, medium, distanceM, reachM, reason,
      }
    })
  })
  const frontend = bom.frontendBom
    ? ethernetConnectivityRows(bom.frontendBom).map((r): ConnectivityRow => ({ ...r, fabric: 'frontend' }))
    : []
  return [...fabricRows, ...frontend]
}
