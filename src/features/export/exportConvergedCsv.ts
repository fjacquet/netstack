import type { ConvergedBOM } from '@/domain/schemas/converged-bom'
import { wrapCsvValue, buildCsvRows } from './exportCsv'
import { buildFCCsvRows } from './exportFCCsv'
import { buildThreeTierCsvRows } from './exportThreeTierCsv'
import { convergedOnlyViolations, withoutSuperseded } from './convergedViolations'

/**
 * Builds a single CSV string combining Ethernet and FC BOM sections.
 * When fcBom is null, only Ethernet rows are included (no FC section separator).
 *
 * Format:
 *   - UTF-8 BOM character on first line
 *   - Single header row (never duplicated)
 *   - Section,Ethernet separator (only when fcBom is present)
 *   - Ethernet data rows
 *   - Section,Fabric A + FC Fabric A rows (only when fcBom is present)
 *   - Section,Fabric B + FC Fabric B rows (only when fcBom is present)
 *   - FC optics, cables, licenses, notes (only when fcBom is present)
 *   - CRLF line endings per RFC 4180
 */
export function buildConvergedCsvString(bom: ConvergedBOM): string {
  const BOM_CHAR = '\uFEFF'
  const header = 'Category,Model / Type,Role,Quantity,Unit,Connectivity,Notes'

  // Network rows: use three-tier rows when topology='three-tier', otherwise Ethernet rows
  // Guard: when topology='three-tier', ethernetBom is null -- use threeTierBom instead
  const networkRows = bom.threeTierBom
    ? buildThreeTierCsvRows({
        ...bom.threeTierBom,
        violations: withoutSuperseded(bom.threeTierBom.violations, bom),
      })
    : bom.ethernetBom
      ? buildCsvRows({
          ...bom.ethernetBom,
          violations: withoutSuperseded(bom.ethernetBom.violations, bom),
        })
      : []

  const sectionLabel = bom.threeTierBom ? 'Three-Tier' : 'Ethernet'

  const allRows: string[] = []

  if (bom.fcBom !== null) {
    // Add network section separator
    allRows.push(
      ['Section', sectionLabel, '', '', '', sectionLabel, ''].map(wrapCsvValue).join(',')
    )
  }

  // Add network data rows (Ethernet or Three-Tier)
  allRows.push(...networkRows)

  if (bom.fcBom !== null) {
    // FC rows (buildFCCsvRows returns string[][] -- needs wrapCsvValue+join)
    const fcRows = buildFCCsvRows(bom.fcBom).map(
      (row) => row.map(wrapCsvValue).join(',')
    )
    allRows.push(...fcRows)
  }

  for (const v of convergedOnlyViolations(bom)) {
    allRows.push(
      [
        'Note', '', 'Rack', '', '', '',
        `Rack Capacity Exceeded: rack ${v.rackNumber} uses ${v.usedU}U of ${v.totalU}U`,
      ].map(wrapCsvValue).join(','),
    )
  }

  return BOM_CHAR + '\r\n' + [header, ...allRows].join('\r\n')
}

/**
 * Triggers a browser download of the converged BOM as a CSV file.
 * Filename: netstack-converged-bom.csv
 */
export function downloadConvergedBomCsv(bom: ConvergedBOM): void {
  const csv = buildConvergedCsvString(bom)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'netstack-converged-bom.csv'
  a.click()
  URL.revokeObjectURL(url)
}
