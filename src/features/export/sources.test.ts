import { describe, it, expect, vi, afterEach } from 'vitest'
import '@/i18n'
import type { FCSizingInput } from '@/domain/schemas/fc-input'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { HPC_NIC_CATALOG, HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import {
  DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_HPC_INPUT, DEFAULT_THREE_TIER_INPUT,
} from '@/domain/schemas/defaults'
import {
  convergedSourceRows, ethernetSourceRows, fcSourceRows, hpcSourceRows, threeTierSourceRows,
} from './sources'

vi.mock('@react-pdf/renderer', () => ({
  Document: ({ children }: { children: unknown }) => children,
  Page: ({ children }: { children: unknown }) => children,
  View: ({ children }: { children: unknown }) => children,
  Text: ({ children }: { children: unknown }) => children,
  StyleSheet: { create: (s: unknown) => s },
}))

describe('ethernetSourceRows', () => {
  const bom = calculateBOM(DEFAULT_ETH_INPUT)
  it('one row per switch model and per cable class used', () => {
    const rows = ethernetSourceRows(bom)
    expect(rows.map((r) => r.model)).toEqual(['S5248F-ON', 'S5232F-ON', 'S3248T-ON', 'DAC (generic)'])
    expect(rows.at(-1)).toMatchObject({ vendor: '—', role: 'Cable' })
    expect(rows[0]).toMatchObject({ vendor: 'Dell', role: 'Leaf' })
  })
  it('joins the roles of a model used twice', () => {
    const b = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, aggregationModel: 'Z9332F-ON', coreModel: 'Z9332F-ON' })
    const z = threeTierSourceRows(b).filter((r) => r.model === 'Z9332F-ON')
    expect(z).toHaveLength(1)
    expect(z[0]?.role).toBe('Aggregation, Core')
  })
  it('maps a missing sourceUrl (JSON override) to unverified, null', async () => {
    const spec = SWITCH_CATALOG['S5248F-ON'] as { sourceUrl: string; verified: boolean }
    const saved = { ...spec }
    spec.sourceUrl = ''
    spec.verified = true
    try {
      const row = ethernetSourceRows(bom)[0]
      expect(row).toMatchObject({ verified: false, sourceUrl: null })
      const { SourcesPage } = await import('./pdf/SourcesPage')
      expect(() => JSON.stringify(SourcesPage({ rows: [row!], connectivity: [] }))).not.toThrow()
    } finally {
      Object.assign(spec, saved)
    }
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

describe('fc and converged rows', () => {
  it('fc: switch then optic used', () => {
    const rows = fcSourceRows(calculateFCBOM(FC_INPUT))
    expect(rows.map((r) => r.model)).toEqual(['G720', 'FC-64G-SW-SFP+'])
    expect(rows[0]?.vendor).toBe('Broadcom (Brocade)')
  })
  it('converged: Ethernet rows then FC rows', () => {
    const b = calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2 })
    const models = convergedSourceRows(b).map((r) => r.model)
    expect(models.indexOf('DAC (generic)')).toBeLessThan(models.indexOf('G720'))
    expect(models).toContain('S5248F-ON')
  })
})

describe('hpcSourceRows', () => {
  it('fabric switches, NIC, then frontend Dell switches, from the HPC catalog', () => {
    const rows = hpcSourceRows(calculateHPCBOM(DEFAULT_HPC_INPUT))
    expect(rows.map((r) => r.model)).toEqual(['QM9700', 'CX7-OSFP', 'S5248F-ON', 'S5232F-ON', 'S3248T-ON'])
    expect(rows[0]).toMatchObject({
      vendor: 'NVIDIA', role: 'Compute leaf, Compute spine',
      verified: HPC_SWITCH_CATALOG.QM9700.verified, sourceUrl: HPC_SWITCH_CATALOG.QM9700.sourceUrl,
    })
    expect(rows[1]).toMatchObject({ verified: HPC_NIC_CATALOG['CX7-OSFP'].verified, sourceUrl: HPC_NIC_CATALOG['CX7-OSFP'].sourceUrl })
  })
  it('only compute rows without storage and frontend', () => {
    const rows = hpcSourceRows(calculateHPCBOM({ ...DEFAULT_HPC_INPUT, quoteNodes: 0 }))
    expect(rows.map((r) => r.model)).toEqual(['QM9700', 'CX7-OSFP'])
  })
})

afterEach(() => vi.restoreAllMocks())

describe('Sources page is the last page of every document', () => {
  type El = { type?: unknown; props?: { children?: unknown } }
  const kids = (n: unknown): El[] => (Array.isArray(n) ? n.flatMap(kids) : n && typeof n === 'object' ? [n as El] : [])
  async function lastPageIsSources(doc: unknown) {
    const { SourcesPage } = await import('./pdf/SourcesPage')
    const pages = kids((doc as El).props?.children)
    expect(pages.at(-1)?.type).toBe(SourcesPage)
    const html = JSON.stringify(SourcesPage((pages.at(-1) as { props: { rows: []; connectivity: [] } }).props))
    expect(html).toContain('Connectivity and sources')
  }
  it('Ethernet', async () => {
    const { NetStackDocument } = await import('./pdf/NetStackDocument')
    await lastPageIsSources(NetStackDocument({ bom: calculateBOM(DEFAULT_ETH_INPUT) }))
  })
  it('three-tier', async () => {
    const { ThreeTierNetStackDocument } = await import('./pdf/ThreeTierNetStackDocument')
    await lastPageIsSources(ThreeTierNetStackDocument({ bom: calculateThreeTierBOM(DEFAULT_THREE_TIER_INPUT) }))
  })
  it('FC', async () => {
    const { FCNetStackDocument } = await import('./pdf/FCNetStackDocument')
    await lastPageIsSources(FCNetStackDocument({ bom: calculateFCBOM(FC_INPUT) }))
  })
  it('converged', async () => {
    const { ConvergedNetStackDocument } = await import('./pdf/ConvergedNetStackDocument')
    await lastPageIsSources(ConvergedNetStackDocument({ bom: calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2 }) }))
  })
  it('HPC', async () => {
    const { HPCNetStackDocument } = await import('./pdf/HPCNetStackDocument')
    await lastPageIsSources(HPCNetStackDocument({ bom: calculateHPCBOM(DEFAULT_HPC_INPUT) }))
  })
})

describe('source row invariants', () => {
  it('FC optics: exactly one catalog optic per speed (the FC optic row is matched by switch speed)', async () => {
    const { FC_OPTICS_CATALOG } = await import('@/domain/catalog/brocade')
    const speeds = Object.values(FC_OPTICS_CATALOG).map((o) => o.speedGbps)
    expect(new Set(speeds).size).toBe(speeds.length)
  })
})
