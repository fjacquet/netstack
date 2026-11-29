import type { FabricBOM, FabricCounts, HPCBOM } from '@/domain/schemas/hpc-bom'
import { buildCsvRows, wrapCsvValue } from './exportCsv'
import type { CsvRow } from './types'

const HEADER = 'Category,Model / Type,Role,Quantity,Unit,Connectivity,Notes'
const FABRIC_LABEL = { compute: 'Compute fabric', storage: 'Storage fabric' } as const

const notesFor = (key: keyof Omit<FabricCounts, 'cabling'>, f: FabricBOM): string =>
  `existing: ${f.existing[key]} / target: ${f.target[key]}`

/** Switch and UFM rows: quantities are to order; existing/target go in the notes. */
function equipmentRows(f: FabricBOM, leafModel: string, spineModel: string): CsvRow[] {
  const conn = `${f.speedGbps}G`
  const switchRow = (key: 'leafs' | 'aggregations' | 'spines', role: string, model: string): CsvRow => ({
    category: 'Switch', modelOrType: model, role, quantity: f.toOrder[key], unit: 'each',
    connectivity: conn, notes: notesFor(key, f),
  })
  return [
    switchRow('leafs', 'Leaf', leafModel),
    ...(f.levels === 3 ? [switchRow('aggregations', 'Aggregation', spineModel)] : []),
    switchRow('spines', 'Spine', spineModel),
    ...(f.toOrder.ufmAppliances > 0 || f.target.ufmAppliances > 0
      ? [{
          category: 'Appliance' as const, modelOrType: 'UFM', role: 'Subnet manager',
          quantity: f.toOrder.ufmAppliances, unit: 'each', connectivity: '', notes: notesFor('ufmAppliances', f),
        }]
      : []),
  ]
}

/** Cable line per tier, plus optics lines only when the engine reports transceivers. */
function cablingRows(f: FabricBOM): CsvRow[] {
  const conn = `${f.speedGbps}G`
  return f.toOrder.cabling.flatMap((c): CsvRow[] => ([
    { category: 'Cable', modelOrType: c.tier, role: c.tier, quantity: c.cables, unit: 'each', connectivity: conn, notes: c.medium },
    { category: 'Transceiver', modelOrType: `${conn} optic (switch side)`, role: c.tier, quantity: c.switchTransceivers, unit: 'each', connectivity: conn, notes: '' },
    { category: 'Transceiver', modelOrType: `${conn} optic (NIC side)`, role: c.tier, quantity: c.nicTransceivers, unit: 'each', connectivity: conn, notes: '' },
  ] satisfies CsvRow[]).filter((r) => r.quantity > 0))
}

/** CSV rows for one fabric; aggregation switches use the spine model. */
export function buildFabricCsvRows(f: FabricBOM, leafModel: string, spineModel: string): CsvRow[] {
  return [...equipmentRows(f, leafModel, spineModel), ...cablingRows(f)]
}

const fabricsOf = (bom: HPCBOM) =>
  [
    { label: FABRIC_LABEL.compute, fabric: bom.compute, input: bom.input.compute },
    { label: FABRIC_LABEL.storage, fabric: bom.storage, input: bom.input.storage },
  ].flatMap(({ label, fabric, input }) =>
    fabric && input ? [{ label, rows: buildFabricCsvRows(fabric, input.leafModel, input.spineModel) }] : [],
  )

export function buildHPCCsvRows(bom: HPCBOM): CsvRow[] {
  return fabricsOf(bom).flatMap((f) => f.rows)
}

const toLine = (cells: readonly string[]): string => cells.map(wrapCsvValue).join(',')
const rowLine = (r: CsvRow): string =>
  toLine([r.category, r.modelOrType, r.role, String(r.quantity), r.unit, r.connectivity, r.notes])
const sectionLine = (label: string): string => toLine(['Section', label, '', '', '', '', ''])

/** UTF-8 BOM, CRLF; sections: Compute fabric, Storage fabric, Frontend & OOB (each only when present). */
export function buildHPCCsvString(bom: HPCBOM): string {
  const fabricSections = fabricsOf(bom).flatMap((f) => [sectionLine(f.label), ...f.rows.map(rowLine)])
  const frontend = bom.frontendBom ? [sectionLine('Frontend & OOB'), ...buildCsvRows(bom.frontendBom)] : []
  return '﻿\r\n' + [HEADER, ...fabricSections, ...frontend].join('\r\n')
}

/** Triggers a browser download of the HPC BOM as netstack-hpc-bom.csv. */
export function downloadHPCBomCsv(bom: HPCBOM): void {
  const blob = new Blob([buildHPCCsvString(bom)], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'netstack-hpc-bom.csv'
  a.click()
  URL.revokeObjectURL(url)
}
