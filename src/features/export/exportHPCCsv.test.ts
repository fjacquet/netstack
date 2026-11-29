import { describe, it, expect } from 'vitest'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { applyRailPreset } from '@/domain/catalog/hpc-rail-presets'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { buildHPCCsvRows, buildHPCCsvString, hasHPCExportContent } from './exportHPCCsv'

const defaultBom = calculateHPCBOM(DEFAULT_HPC_INPUT)
const lines = (csv: string) => csv.split('\r\n')

describe('buildHPCCsvString', () => {
  const csv = buildHPCCsvString(defaultBom)

  it('starts with the UTF-8 BOM and uses CRLF', () => {
    expect(csv.startsWith('﻿\r\n')).toBe(true)
  })

  it('lists compute leaf and spine switches to order', () => {
    expect(lines(csv).some((l) => l.startsWith('Switch,QM9700,Leaf,8,'))).toBe(true)
    expect(lines(csv).some((l) => l.startsWith('Switch,QM9700,Spine,16,'))).toBe(true)
  })

  it('has compute and frontend sections but no storage section when storage is null', () => {
    expect(lines(csv)).toContain('Section,Compute fabric,,,,,')
    expect(lines(csv).some((l) => l.startsWith('Section,Frontend & OOB'))).toBe(true)
    expect(csv).not.toContain('Storage fabric')
  })

  it('omits the frontend section when frontendBom is null', () => {
    expect(buildHPCCsvString({ ...defaultBom, frontendBom: null })).not.toContain('Frontend & OOB')
  })
})

describe('rail-optimized', () => {
  const h100 = calculateHPCBOM({
    ...DEFAULT_HPC_INPUT, targetNodes: 128, quoteNodes: 128,
    compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
  })

  it('appends the rail text to leaf notes', () => {
    const notes = buildHPCCsvRows(h100).find((r) => r.role === 'Leaf')?.notes
    expect(notes?.endsWith('; rail-optimized, 4 SU of 32 nodes, 8 rails per plane')).toBe(true)
  })

  describe('3 levels (core tier)', () => {
    const core = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 512, quoteNodes: 512,
      compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
    })
    const rows = buildHPCCsvRows(core).filter((r) => r.category === 'Switch')

    it('names the tiers Leaf / Spine / Core', () => {
      expect(rows.map((r) => r.role)).toEqual(['Leaf', 'Spine', 'Core'])
    })

    it('leaf notes end with pods and core groups', () => {
      expect(rows[0].notes.endsWith(', 4 pods, 32 core groups')).toBe(true)
    })
  })

  it('fat-tree notes have no rail text', () => {
    expect(buildHPCCsvRows(defaultBom).find((r) => r.role === 'Leaf')?.notes).not.toContain('rail')
  })
})

describe('planes', () => {
  const two = calculateHPCBOM({
    ...DEFAULT_HPC_INPUT,
    compute: { ...DEFAULT_HPC_INPUT.compute, nicModel: 'CX8-C8180', planes: 2, nodeLeafMedium: 'optics' },
  })
  const leaf = (b: typeof two) => buildHPCCsvRows(b).find((r) => r.role === 'Leaf')

  it('appends the per-plane split to notes', () => {
    expect(leaf(two)?.notes).toBe('existing: 0 / target: 64; 2 planes × 32 per plane')
  })

  it('single plane notes unchanged', () => {
    expect(leaf(defaultBom)?.notes).toBe('existing: 0 / target: 32')
  })
})

describe('buildHPCCsvRows', () => {
  it('adds an Appliance UFM row with forceUfm', () => {
    const bom = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      quoteNodes: 1024,
      compute: { ...DEFAULT_HPC_INPUT.compute, forceUfm: true },
    })
    const ufm = buildHPCCsvRows(bom).find((r) => r.category === 'Appliance')
    expect(ufm).toMatchObject({ modelOrType: 'UFM', quantity: 2 })
  })

  it('skips zero-quantity cable and transceiver lines', () => {
    expect(buildHPCCsvRows(defaultBom).every((r) => r.quantity > 0)).toBe(true)
  })
})

describe('cable lines', () => {
  it('carry medium and speed in the type column, tier and links in the notes', () => {
    const cables = buildHPCCsvRows(defaultBom).filter((r) => r.category === 'Cable')
    expect(cables).toContainEqual(
      expect.objectContaining({ modelOrType: 'AOC 400G', role: 'node-leaf', quantity: 256, notes: 'node-leaf, 256 links' }),
    )
    expect(cables).toContainEqual(expect.objectContaining({ modelOrType: 'Optics 400G', role: 'leaf-upper' }))
  })
})

describe('buildHPCCsvString fabrics', () => {
  it('adds an Aggregation row with the spine model for a 3-level fabric', () => {
    const bom = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      targetNodes: 5000,
      quoteNodes: 5000,
      compute: { ...DEFAULT_HPC_INPUT.compute, spineModel: 'QM9700' },
    })
    expect(bom.compute?.levels).toBe(3)
    expect(lines(buildHPCCsvString(bom)).some((l) => l.startsWith('Switch,QM9700,Aggregation,'))).toBe(true)
  })

  it('adds a Storage fabric section when storage is configured', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, storage: DEFAULT_HPC_INPUT.compute })
    expect(lines(buildHPCCsvString(bom))).toContain('Section,Storage fabric,,,,,')
  })
})

describe('hasHPCExportContent', () => {
  it('is true for a sized BOM and false when no fabric and no frontend exist', () => {
    expect(hasHPCExportContent(defaultBom)).toBe(true)
    expect(hasHPCExportContent({ ...defaultBom, compute: null, storage: null, frontendBom: null })).toBe(false)
  })
})

describe('Dragonfly+ CSV', () => {
  const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } })
  const rows = buildHPCCsvRows(bom)
  it('leaf notes carry groups and links per group pair', () => {
    const leaf = rows.find((r) => r.category === 'Switch' && r.role === 'Leaf')!
    expect(leaf.notes.endsWith(', 4 groups, 341 links per group pair')).toBe(true)
  })
  it('has a global cable line of 2046', () => {
    expect(rows.find((r) => r.category === 'Cable' && r.role === 'global')!.quantity).toBe(2046)
  })
})
