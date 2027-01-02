/** Every output against the BOM: alerts, switches and cables must match in CSV and PDF. */
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect, vi } from 'vitest'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import { buildCsvRows } from './exportCsv'
import { buildFCCsvRows } from './exportFCCsv'
import { buildThreeTierCsvRows } from './exportThreeTierCsv'
import { BOMPage } from './pdf/BOMPage'
import { FCBOMPage } from './pdf/FCBOMPage'
import { ThreeTierBOMPage } from './pdf/ThreeTierBOMPage'
import { ThreeTierViolationsPage } from './pdf/ThreeTierViolationsPage'
import { ViolationsPage } from './pdf/ViolationsPage'
import { InputsPage } from './pdf/InputsPage'
import { TopologyPage } from './pdf/TopologyPage'

vi.mock('@react-pdf/renderer', () => {
  const Row = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return { Page: Row, View: Row, Text: ({ children }: { children?: ReactNode }) => <span>{children}|</span>, Image: () => null, StyleSheet: { create: <T,>(s: T) => s } }
})

const pdfText = (page: ReactElement) => {
  const holder = document.createElement('div')
  holder.innerHTML = renderToStaticMarkup(page)
  return holder.textContent ?? ''
}
const racks = (n: number) => Array.from({ length: n }, () => ({ serverCount: 16 }))
const border = { borderLeafModel: 'S5212F-ON', borderLeafCount: 2 } as const

const clos = calculateBOM({ ...DEFAULT_ETH_INPUT, ...border, cableType: 'fiber' })
const tt = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...border, cableType: 'fiber' })
const fc = calculateFCBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2, storageTargetPorts: 32 })

describe('alerts in the exports', () => {
  const mismatch = calculateBOM({ ...DEFAULT_ETH_INPUT, connectivityType: '100G' })
  const farAoc = { cableType: 'AOC', racksAdjacent: false, patchPanelDistanceM: 50 } as const

  it('a server speed the leaf cannot run is flagged, in both directions', () => {
    expect(mismatch.violations).toContainEqual({ code: 'SERVER_SPEED_MISMATCH', model: 'S5248F-ON', selectedGbE: 100, actualGbE: 25 })
    const z = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, accessModel: 'Z9264F-ON' })
    expect(z.violations).toContainEqual({ code: 'SERVER_SPEED_MISMATCH', model: 'Z9264F-ON', selectedGbE: 25, actualGbE: 100 })
    expect(calculateBOM(DEFAULT_ETH_INPUT).violations.some((v) => v.code === 'SERVER_SPEED_MISMATCH')).toBe(false)

    const text = '100G servers selected, but S5248F-ON ports run at 25G'
    expect(buildCsvRows(mismatch).join('\n')).toContain(text)
    expect(pdfText(<ViolationsPage violations={mismatch.violations} />)).toContain(text)
    expect(buildThreeTierCsvRows(z).join('\n')).toContain('25G servers selected, but Z9264F-ON ports run at 100G')
    expect(pdfText(<ThreeTierViolationsPage violations={z.violations} />)).toContain('25G servers selected, but Z9264F-ON ports run at 100G')
  })

  it('AOC runs beyond their reach are flagged', () => {
    const c = calculateBOM({ ...DEFAULT_ETH_INPUT, ...farAoc })
    const t = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...farAoc })
    const violation = { code: 'AOC_DISTANCE_ADVISORY', computedDistanceM: 120, aocLimitM: 30 }
    expect(c.violations).toContainEqual(violation)
    expect(t.violations).toContainEqual(violation)
    for (const out of [buildCsvRows(c).join(), pdfText(<ViolationsPage violations={c.violations} />), buildThreeTierCsvRows(t).join(), pdfText(<ThreeTierViolationsPage violations={t.violations} />)]) {
      expect(out).toContain('120m cable exceeds the 30m AOC reach')
    }
    expect(calculateBOM({ ...DEFAULT_ETH_INPUT, cableType: 'AOC' }).violations).toEqual([])
  })

  it('the spine alert counts border leafs by name', () => {
    const full = calculateBOM({ ...DEFAULT_ETH_INPUT, ...border, racks: racks(16) })
    expect(buildCsvRows(full).join()).toContain('34 leafs and border leafs exceed 32 port capacity')
    expect(pdfText(<ViolationsPage violations={full.violations} />)).toContain('34 leaf and border leaf switches exceed')
  })
})

describe('every switch and cable is in the CSV and the PDF', () => {
  const closLines: [string, number][] = [
    ['S5248F-ON', clos.leafSwitches], ['S5232F-ON', clos.spineSwitches], ['S3248T-ON', clos.oobSwitches], ['S5212F-ON', clos.borderLeafSwitches],
    ['Server-Leaf', clos.serverLeafCables], ['Leaf-Spine', clos.leafSpineCables], ['Server-OOB', clos.serverOobCables],
    ['VLT Interconnect', clos.vltCables], ['Border Leaf', clos.borderLeafCables], ['SFP28', clos.sfp28Count], ['QSFP28', clos.qsfp28Count],
  ]
  const ttLines: [string, number][] = [
    ['S5248F-ON', tt.accessSwitches], ['Z9264F-ON', tt.aggregationSwitches], ['Z9332F-ON', tt.coreSwitches], ['S3248T-ON', tt.oobSwitches], ['S5212F-ON', tt.borderLeafSwitches],
    ['Server-Access', tt.serverAccessCables], ['Access-Aggr', tt.accessAggrCables], ['Aggr-Core', tt.aggrCoreCables], ['Server-OOB', tt.serverOobCables],
    ['VLT Interconnect', tt.vltCables], ['Border Leaf', tt.borderLeafCables], ['SFP28', tt.sfp28Count], ['QSFP28', tt.qsfp28Count],
  ]
  const fcLines: [string, number][] = [
    ['G720', fc.fabricASwitches], ['Host/Storage Cable', (fc.hostPortsPerFabric + fc.storagePortsPerFabric) * 2], ['ISL Cable', fc.islCables],
    ['FC SFP', fc.fcOpticsCount],
  ]
  /** A PDF row reads `part…|role|qty|`; a CSV row `category,part,role,qty,…`. */
  const check = (lines: [string, number][], csv: string[], pdf: string) => {
    for (const [part, qty] of lines) {
      expect(csv.some((r) => r.split(',')[1] === part && r.split(',')[3] === String(qty)), `CSV ${part} ${qty}`).toBe(true)
      expect(new RegExp(`(^|\\|)${part}[^|]*\\|[^|]*\\|${qty}\\|`).test(pdf), `PDF ${part} ${qty}`).toBe(true)
    }
  }

  it('leaf-spine', () => check(closLines, buildCsvRows(clos), pdfText(<BOMPage bom={clos} />)))
  it('three-tier', () => check(ttLines, buildThreeTierCsvRows(tt), pdfText(<ThreeTierBOMPage bom={tt} />)))
  it('FC', () => check(fcLines, buildFCCsvRows(fc).map((r) => r.join(',')), pdfText(<FCBOMPage bom={fc} />)))
})

describe('what a customer reads', () => {
  it('owned switches are explained next to their 0', () => {
    const owned = calculateBOM({ ...DEFAULT_ETH_INPUT, existingSpinesDeployed: true })
    const ownedCore = calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, existingCoreDeployed: true })
    expect(pdfText(<BOMPage bom={owned} />)).toContain('S5232F-ON|Spine (existing)|0|')
    expect(pdfText(<ThreeTierBOMPage bom={ownedCore} />)).toContain('Z9332F-ON|Core (existing)|0|')
    expect(buildCsvRows(owned).find((row) => row.includes(',Spine,'))).toMatch(/,0,each,100G,existing$/)
    expect(buildThreeTierCsvRows(ownedCore).find((row) => row.includes(',Core,'))).toMatch(/,0,each,400G,existing$/)
  })

  it('the inputs page does not invent a port type', () => {
    expect(pdfText(<InputsPage input={{ ...DEFAULT_ETH_INPUT, connectivityType: '100G' }} />)).toContain('|100G|')
  })

  it('the diagram caption names the topology', () => {
    expect(pdfText(<TopologyPage topoDiagramPng="x" />)).toContain('Dell Leaf-Spine topology')
    expect(pdfText(<TopologyPage topoDiagramPng="x" topology="Three-Tier" />)).toContain('Dell Three-Tier topology')
  })
})

describe('PDF parts pages', () => {
  const pages = [pdfText(<BOMPage bom={clos} />), pdfText(<ThreeTierBOMPage bom={tt} />), pdfText(<FCBOMPage bom={fc} />)]

  it('avoid characters the built-in PDF font cannot print', () => {
    for (const text of pages) expect(text).not.toMatch(/[≤≥→]/)
  })

  it('give border leaf cables a length, like the CSV', () => {
    expect(pages[0]).toMatch(/Border Leaf\|4\|10m\|/)
    expect(pages[1]).toMatch(/Border Leaf\|4\|10m\|/)
  })
})

describe('CSV speeds come from the hardware', () => {
  const speeds = (rows: string[]) =>
    Object.fromEntries(rows.map((r) => r.split(',')).filter((r) => r[0] === 'Switch' || r[0] === 'Cable').map((r) => [r[2], r[5]]))

  it('leaf-spine, whatever server speed is selected', () => {
    const expected = { Leaf: '25G', Spine: '100G', OOB: '1G', 'Border Leaf': '100G', 'Leaf-Spine': '100G', 'Server-Leaf': '25G', 'Server-OOB': '1G', VLT: '100G' }
    expect(speeds(buildCsvRows(clos))).toEqual(expected)
    expect(speeds(buildCsvRows(calculateBOM({ ...DEFAULT_ETH_INPUT, ...border, connectivityType: '100G' })))).toEqual(expected)
  })

  it('three-tier', () => {
    expect(speeds(buildThreeTierCsvRows(calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, aggregationModel: 'Z9332F-ON' })))).toEqual({
      Access: '25G', Aggregation: '400G', Core: '400G', OOB: '1G', 'Server-Access': '25G', 'Access-Aggr': '100G', 'Aggr-Core': '400G', 'Server-OOB': '1G', VLT: '100G',
    })
  })

  it('the cable schedule uses the same speeds', () => {
    expect(buildCsvRows(clos).find((r) => r.startsWith('Cable Schedule,Leaf-Spine'))).toContain(',100G,')
  })
})
