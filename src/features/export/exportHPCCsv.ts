import type { FabricBOM, FabricCounts, HPCBOM } from '@/domain/schemas/hpc-bom'
import { railCore } from '@/domain/engine/hpc/rail-groups'
import { buildCsvRows, wrapCsvValue } from './exportCsv'
import type { CsvRow } from './types'

const HEADER = 'Category,Model / Type,Role,Quantity,Unit,Connectivity,Notes'
const MEDIUM_LABEL = { dac: 'DAC', 'active-copper': 'Active copper', aoc: 'AOC', optics: 'Optics' } as const
const FABRIC_LABEL = { compute: 'Compute fabric', storage: 'Storage fabric' } as const

/** True when the BOM holds at least one fabric or a frontend network; an all-null BOM has nothing to export. */
export const hasHPCExportContent = (bom: HPCBOM): boolean => !!(bom.compute || bom.storage || bom.frontendBom)

const railNote = (f: FabricBOM): string =>
  f.rail
    ? `; rail-optimized, ${f.rail.targetSUs} SU of ${f.rail.suNodes} nodes, ${f.rail.railsPerPlane} rails per plane` +
      (railCore(f) ? `, ${f.rail.pods} pods, ${f.rail.spinesPerPod} core groups` : '')
    : ''

const dragonflyNote = (f: FabricBOM): string =>
  f.dragonfly
    ? `; Dragonfly+, ${f.dragonfly.leafsPerGroup} leafs × ${f.dragonfly.spinesPerGroup} spines per group, ` +
      `${f.dragonfly.groups} groups, ${f.dragonfly.linksPerGroupPair} links per group pair`
    : ''

const notesFor = (key: keyof Omit<FabricCounts, 'cabling'>, f: FabricBOM): string =>
  `existing: ${f.existing[key]} / target: ${f.target[key]}` +
  (f.planes > 1 ? `; ${f.planes} planes × ${f.target[key] / f.planes} per plane` : '') +
  railNote(f) +
  dragonflyNote(f)

/** Switch and UFM rows: quantities are to order; existing/target go in the notes. */
function equipmentRows(f: FabricBOM): CsvRow[] {
  const conn = `${f.speedGbps}G`
  const switchRow = (key: 'leafs' | 'aggregations' | 'spines', role: string, model: string): CsvRow => ({
    category: 'Switch', modelOrType: model, role, quantity: f.toOrder[key], unit: 'each',
    connectivity: conn, notes: notesFor(key, f),
  })
  const [upperRole, topRole] = railCore(f) ? ['Spine', 'Core'] : ['Aggregation', 'Spine']
  return [
    switchRow('leafs', 'Leaf', f.leafModel),
    ...(f.levels === 3 ? [switchRow('aggregations', upperRole, f.spineModel)] : []),
    switchRow('spines', topRole, f.spineModel),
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
    { category: 'Cable', modelOrType: `${MEDIUM_LABEL[c.medium]} ${conn}`, role: c.tier, quantity: c.cables, unit: 'each', connectivity: conn, notes: `${c.tier}, ${c.links} links` },
    { category: 'Transceiver', modelOrType: `${conn} optic (switch side)`, role: c.tier, quantity: c.switchTransceivers, unit: 'each', connectivity: conn, notes: '' },
    { category: 'Transceiver', modelOrType: `${conn} optic (NIC side)`, role: c.tier, quantity: c.nicTransceivers, unit: 'each', connectivity: conn, notes: '' },
  ] satisfies CsvRow[]).filter((r) => r.quantity > 0))
}

/** CSV rows for one fabric; aggregation switches use the spine model. */
export function buildFabricCsvRows(f: FabricBOM): CsvRow[] {
  return [...equipmentRows(f), ...cablingRows(f)]
}

const fabricsOf = (bom: HPCBOM) =>
  [
    { label: FABRIC_LABEL.compute, fabric: bom.compute },
    { label: FABRIC_LABEL.storage, fabric: bom.storage },
  ].flatMap(({ label, fabric }) => (fabric ? [{ label, rows: buildFabricCsvRows(fabric) }] : []))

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
