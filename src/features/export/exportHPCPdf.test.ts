import { describe, it, expect, vi } from 'vitest'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { applyRailPreset } from '@/domain/catalog/hpc-rail-presets'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'

vi.mock('@react-pdf/renderer', () => ({
  pdf: () => ({ toBlob: () => Promise.resolve(new Blob(['test'], { type: 'application/pdf' })) }),
  Document: ({ children }: { children: unknown }) => children,
  Page: ({ children }: { children: unknown }) => children,
  View: ({ children }: { children: unknown }) => children,
  Text: ({ children }: { children: unknown }) => children,
  Image: () => null,
  StyleSheet: { create: (s: unknown) => s },
  Font: { register: () => {} },
}))

describe('generateHPCPdfBlob', () => {
  it('returns a PDF Blob', async () => {
    const { generateHPCPdfBlob } = await import('./exportHPCPdf')
    const blob = await generateHPCPdfBlob(calculateHPCBOM(DEFAULT_HPC_INPUT))
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('application/pdf')
  })
})

describe('HPCFabricPage rail', () => {
  it('header mentions rail-optimized SUs', async () => {
    const { HPCFabricPage } = await import('./pdf/HPCFabricPage')
    const bom = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 128, quoteNodes: 128,
      compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
    })
    expect(JSON.stringify(HPCFabricPage({ fabric: bom.compute! }))).toContain('rail-optimized, 4 SU')
  })
})

describe('HPCFabricPage rail core', () => {
  it('header mentions the pods', async () => {
    const { HPCFabricPage } = await import('./pdf/HPCFabricPage')
    const bom = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 512, quoteNodes: 512,
      compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
    })
    expect(JSON.stringify(HPCFabricPage({ fabric: bom.compute! }))).toContain('4 pods')
  })
})

describe('HPCFabricPage', () => {
  it('header mentions planes when more than one', async () => {
    const { HPCFabricPage } = await import('./pdf/HPCFabricPage')
    const bom = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      compute: { ...DEFAULT_HPC_INPUT.compute, nicModel: 'CX8-C8180', planes: 2, nodeLeafMedium: 'optics' },
    })
    expect(JSON.stringify(HPCFabricPage({ fabric: bom.compute! }))).toContain(', 2 planes')
  })
})

describe('HPCNetStackDocument', () => {
  it('renders HPC violations, advisories and fabric pages into the element tree', async () => {
    await import('@/i18n')
    const { HPCNetStackDocument } = await import('./pdf/HPCNetStackDocument')
    const bom = {
      ...calculateHPCBOM({ ...DEFAULT_HPC_INPUT, storage: DEFAULT_HPC_INPUT.compute }),
      violations: [{ code: 'HPC_FABRIC_CAPACITY_EXCEEDED' as const, fabric: 'compute' as const, endpoints: 5000, maxEndpoints: 2048 }],
      advisories: [{ code: 'HPC_UNVERIFIED_CATALOG' as const, modelId: 'QM9700' }],
    }
    const tree = JSON.stringify(HPCNetStackDocument({ bom }))
    expect(tree).toContain('"fabric":"storage"')
    expect(tree).toContain('Fabric capacity exceeded')
    expect(tree).toContain('Unverified catalog entry')
  })
})

describe('HPCFabricPage Dragonfly+', () => {
  it('header mentions the groups', async () => {
    const { HPCFabricPage } = await import('./pdf/HPCFabricPage')
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } })
    expect(JSON.stringify(HPCFabricPage({ fabric: bom.compute! }))).toContain('Dragonfly+ · 4 groups')
  })
})
