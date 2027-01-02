import { describe, it, expect, vi } from 'vitest'
import '@/i18n'
import i18n from 'i18next'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import type { FCSizingInput } from '@/domain/schemas/fc-input'
import {
  DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_HPC_INPUT, DEFAULT_THREE_TIER_INPUT,
} from '@/domain/schemas/defaults'
import {
  type ConnectivityRow, convergedConnectivityRows, ethernetConnectivityRows, fcConnectivityRows, hpcConnectivityRows,
  threeTierConnectivityRows,
} from './connectivity'

vi.mock('@react-pdf/renderer', () => ({
  Document: ({ children }: { children: unknown }) => children,
  Page: ({ children }: { children: unknown }) => children,
  View: ({ children }: { children: unknown }) => children,
  Text: ({ children }: { children: unknown }) => children,
  StyleSheet: { create: (s: unknown) => s },
}))

const link = (rows: ConnectivityRow[], name: string) => rows.find((r) => r.link === name)

describe('ethernetConnectivityRows', () => {
  const rows = ethernetConnectivityRows(calculateBOM(DEFAULT_ETH_INPUT))
  it('default 25G DAC: server-leaf, leaf-spine, VLT, OOB', () => {
    expect(rows.map((r) => r.link)).toEqual(['serverLeaf', 'leafSpine', 'vlt', 'oob'])
    expect(link(rows, 'serverLeaf')).toMatchObject({ ports: 'SFP28', medium: 'Passive DAC', reason: { key: 'withinCopper' } })
    expect(link(rows, 'leafSpine')?.ports).toBe('QSFP28')
    expect(link(rows, 'vlt')?.ports).toBe('QSFP28-DD')
    expect(link(rows, 'oob')).toMatchObject({ ports: 'RJ45', medium: '1G RJ45, Cat6', distanceM: null, reachM: 100 })
  })
  it('DAC beyond reach gives beyondReach, as the engine advisory does', () => {
    const input = { ...DEFAULT_ETH_INPUT, racksAdjacent: false, patchPanelDistanceM: 3 }
    const bom = calculateBOM(input)
    expect(bom.violations.some((v) => v.code === 'DAC_DISTANCE_ADVISORY')).toBe(true)
    const r = link(ethernetConnectivityRows(bom), 'leafSpine')
    expect(r?.reason.key).toBe('beyondReach')
    expect(r?.distanceM).toBeGreaterThan(r?.reachM ?? 0)
  })
  it('AOC uses its per-speed reach', () => {
    const r = link(ethernetConnectivityRows(calculateBOM({ ...DEFAULT_ETH_INPUT, cableType: 'AOC' })), 'serverLeaf')
    expect(r).toMatchObject({ medium: 'AOC', reachM: 10, reason: { key: 'aocChosen' } })
  })
  it('100G fiber: SR4 on OM4, LR4 on OS2 beyond 100 m', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, connectivityType: '100G', cableType: 'fiber' })
    expect(link(ethernetConnectivityRows(bom), 'leafSpine')?.medium).toBe('100G SR4, OM4, MPO-12')
    const far = { ...bom, cableSchedule: { serverLeafSkuM: 3, leafSpineSkuM: 250, vltSkuM: 1 } }
    expect(link(ethernetConnectivityRows(far), 'leafSpine')).toMatchObject({ medium: '100G LR4, OS2, LC duplex', reachM: 10000 })
  })
})

describe('threeTierConnectivityRows', () => {
  it('one row per tier link, VLT and OOB', () => {
    const rows = threeTierConnectivityRows(calculateThreeTierBOM(DEFAULT_THREE_TIER_INPUT))
    expect(rows.map((r) => r.link)).toEqual(['serverLeaf', 'accessAgg', 'aggCore', 'vlt', 'oob'])
  })
})

const FC_INPUT: FCSizingInput = {
  racks: [{ serverCount: 20 }, { serverCount: 20 }],
  hbaPortsPerServer: 2,
  storageTargetPorts: 8,
  storageArrayCount: 1,
  fcSwitchModel: 'G720',
  islPortsPerSwitch: 4,
  rackSize: '42U',
  serverUHeight: '1U',
  preferredGeneration: 'gen7',
  directorPorts: 'rear',
}

describe('fcConnectivityRows', () => {
  const bom = calculateFCBOM(FC_INPUT)
  it('default: SWL on OM4', () => {
    const rows = fcConnectivityRows(bom)
    expect(link(rows, 'fcHost')).toMatchObject({ medium: '64G SWL, OM4, LC duplex', reachM: 100, distanceM: null })
  })
  it('beyond the SWL reach: LWL on OS2', () => {
    const r = link(fcConnectivityRows({ ...bom, islCables: 4, islCableLengthSkuM: 500 }), 'fcIsl')
    expect(r).toMatchObject({ medium: '64G LWL, OS2, LC duplex', reachM: 10000, distanceM: 500 })
  })
})

describe('convergedConnectivityRows', () => {
  it('Ethernet rows then FC rows', () => {
    const names = convergedConnectivityRows(calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2 })).map((r) => r.link)
    expect(names.indexOf('serverLeaf')).toBeLessThan(names.indexOf('fcHost'))
  })
})

describe('hpcConnectivityRows', () => {
  it('default: compute rows with cage pairs', () => {
    const rows = hpcConnectivityRows(calculateHPCBOM(DEFAULT_HPC_INPUT))
    expect(rows.filter((r) => r.fabric === 'compute').map((r) => r.link)).toEqual(['nodeLeaf', 'leafUpper'])
    expect(link(rows, 'nodeLeaf')).toMatchObject({ ports: 'OSFP / OSFP', distanceM: 3 })
  })
  it('storage and frontend add rows; a tier with 0 links is omitted', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, storage: { ...DEFAULT_HPC_INPUT.compute, tech: 'ethernet', leafModel: 'SN5600', spineModel: 'SN5600', nicModel: 'CX7-OSFP' } })
    const rows = hpcConnectivityRows(bom)
    expect(rows.filter((r) => r.fabric === 'storage').length).toBeGreaterThan(0)
    expect(rows.filter((r) => r.fabric === 'frontend').map((r) => r.link)).toContain('serverLeaf')
    const none = hpcConnectivityRows({ ...bom, compute: bom.compute && { ...bom.compute, toOrder: { ...bom.compute.toOrder, cabling: bom.compute.toOrder.cabling.map((t) => ({ ...t, links: 0 })) } } })
    expect(none.filter((r) => r.fabric === 'compute')).toEqual([])
  })
})

describe('SourcesPage', () => {
  it('shows the new title and no verified/check text', async () => {
    const { SourcesPage } = await import('./pdf/SourcesPage')
    const rows = ethernetConnectivityRows(calculateBOM(DEFAULT_ETH_INPUT))
    const text = JSON.stringify(SourcesPage({
      rows: [{ model: 'S5248F-ON', vendor: 'Dell', role: 'Leaf', verified: false, sourceUrl: null }],
      connectivity: rows,
    }))
    expect(text).toContain(i18n.t('sources.title'))
    expect(i18n.t('sources.title')).toBe('Connectivity and sources')
    expect(text).not.toMatch(/verified|check/i)
  })
})

describe('HPC optic variant', () => {
  it('names the single-mode variant behind the 500 m optics reach (default QM9700 400G leaf-upper)', () => {
    const rows = hpcConnectivityRows(calculateHPCBOM(DEFAULT_HPC_INPUT))
    const upper = rows.find((r) => r.fabric === 'compute' && r.link === 'leafUpper')
    expect(upper?.medium).toBe('400G DR4, OS2, MPO-12/APC')
    expect(upper?.reason.values.variant).toBe('400G DR4, OS2, MPO-12/APC')
    expect(rows.find((r) => r.fabric === 'compute' && r.link === 'nodeLeaf')?.medium).toBe('400G AOC')
  })
})

describe('copper reach per link speed', () => {
  it('a 5 m leaf-spine cable at 100G is within reach even with 25G servers', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 16 }] })
    const row = ethernetConnectivityRows(bom).find((r) => r.link === 'leafSpine')
    expect(row).toMatchObject({ distanceM: 5, reachM: 5, reason: { key: 'withinCopper' } })
  })
})
