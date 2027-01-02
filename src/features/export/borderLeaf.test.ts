/** Border leafs: links, ports and optics in the engines, then the same quantities in every output. */
import { describe, it, expect } from 'vitest'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import type { SizingInput } from '@/domain/schemas/input'
import type { ThreeTierSizingInput } from '@/domain/schemas/three-tier-input'
import { closCables, threeTierCables } from '@/features/sizing/kpiTotals'
import { ethernetConnectivityRows, threeTierConnectivityRows } from './connectivity'
import { buildCsvRows } from './exportCsv'
import { buildThreeTierCsvRows } from './exportThreeTierCsv'

const racks = (n: number, serverCount = 16) => Array.from({ length: n }, () => ({ serverCount }))
const border = { borderLeafModel: 'S5248F-ON', borderLeafCount: 2 } as const
const clos = (input: Partial<SizingInput>) => calculateBOM({ ...DEFAULT_ETH_INPUT, ...input })
const threeTier = (input: Partial<ThreeTierSizingInput>) => calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...input })
/** Aggregations use all their uplinks, so two core switches are exactly full before border leafs. */
const fullCore = { racks: racks(3), activeUplinksPerAggregation: 32 }

describe('border leafs in leaf-spine', () => {
  it('use one port on each spine, with cables and optics', () => {
    const bom = clos({ ...border, racks: racks(16), cableType: 'fiber' })
    expect(bom.borderLeafCables).toBe(4)
    expect(bom.leafSpineCables).toBe(64)
    expect(bom.qsfp28Count).toBe(136)
    expect(bom.violations).toContainEqual({ code: 'SPINE_CAPACITY_EXCEEDED', leafCount: 34, maxLeafs: 32 })
  })

  it('add a spine when the leafs alone fill them', () => {
    expect(clos({ racks: racks(32) }).spineSwitches).toBe(2)
    expect(clos({ ...border, racks: racks(32) }).spineSwitches).toBe(3)
  })

  it('model "none" counts nothing, even with a count left over', () => {
    const bom = clos({ borderLeafModel: 'none', borderLeafCount: 2, racks: racks(16) })
    expect(bom.borderLeafCables).toBe(0)
    expect(bom.violations.some((v) => v.code === 'SPINE_CAPACITY_EXCEEDED')).toBe(false)
  })

  it('stay finite with an empty rack', () => {
    const bom = clos({ ...border, racks: racks(1, 0) })
    const numbers = Object.values(bom).filter((v) => typeof v === 'number')
    expect(numbers.every(Number.isFinite)).toBe(true)
  })
})

describe('border leafs in three-tier', () => {
  it('take core ports, adding a core switch when the core was full', () => {
    expect(threeTier(fullCore)).toMatchObject({ coreSwitches: 2, borderLeafCables: 0 })
    const bom = threeTier({ ...fullCore, ...border })
    expect(bom).toMatchObject({ coreSwitches: 3, borderLeafCables: 6 })
    expect(bom.violations.some((v) => v.code === 'CORE_CAPACITY_EXCEEDED')).toBe(false)
  })
})

describe('border leaf cables in the outputs', () => {
  const closBom = clos({ ...border })
  const ttBom = threeTier({ ...fullCore, ...border })

  it('both CSVs list them at 100G with their length', () => {
    for (const rows of [buildCsvRows(closBom), buildThreeTierCsvRows(ttBom)]) {
      expect(rows.find((r) => r.startsWith('Cable,Border Leaf,'))).toMatch(/^Cable,Border Leaf,Border Leaf,\d+,each,100G,DAC$/)
      expect(rows.some((r) => r.startsWith('Cable Schedule,Border Leaf,'))).toBe(true)
    }
    expect(buildCsvRows(closBom).join('\n')).toContain('Cable,Border Leaf,Border Leaf,4,')
    expect(buildThreeTierCsvRows(ttBom).join('\n')).toContain('Cable,Border Leaf,Border Leaf,6,')
  })

  it('are absent without border leafs', () => {
    expect(buildCsvRows(clos({})).join('\n')).not.toContain('Border Leaf')
    expect(ethernetConnectivityRows(clos({})).some((r) => r.link === 'borderLeaf')).toBe(false)
  })

  it('appear in the connectivity table', () => {
    expect(ethernetConnectivityRows(closBom).find((r) => r.link === 'borderLeaf')).toMatchObject({ count: 4, speedGbps: 100 })
    expect(threeTierConnectivityRows(ttBom).find((r) => r.link === 'borderLeaf')).toMatchObject({ count: 6, speedGbps: 100 })
  })

  it('count in the cable totals', () => {
    expect(closCables(closBom)).toBe(
      closBom.leafSpineCables + closBom.serverLeafCables + closBom.serverOobCables + closBom.vltCables + 4)
    expect(threeTierCables(ttBom)).toBe(
      ttBom.serverAccessCables + ttBom.accessAggrCables + ttBom.aggrCoreCables + ttBom.serverOobCables + ttBom.vltCables + 6)
  })
})
