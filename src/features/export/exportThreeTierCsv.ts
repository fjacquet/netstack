import { downloadCsv } from '@/lib/downloadBlob'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import type { SwitchSpec } from '@/domain/catalog/types'
import { coresToOrder } from '@/domain/engine/to-order'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import { cableLengthText } from './cableLengthText'
import { wrapCsvValue } from './exportCsv'

/** Models without a separate uplink group use their only port speed. */
const uplinkSpeedOf = (spec: SwitchSpec): number => spec.uplinkSpeedGbE ?? spec.downlinkSpeedGbE

/**
 * Builds 7-column CSV rows for a three-tier BOM.
 * Columns: Category, Model / Type, Role, Quantity, Unit, Connectivity, Notes
 */
export function buildThreeTierCsvRows(bom: ThreeTierBOM): string[] {
  const rows: string[][] = []
  const access = SWITCH_CATALOG[bom.input.accessModel]
  const aggregation = SWITCH_CATALOG[bom.input.aggregationModel]
  const serverSpeed = `${access.downlinkSpeedGbE}G`
  const accessUplink = `${access.uplinkSpeedGbE}G`
  const aggregationUplink = `${uplinkSpeedOf(aggregation)}G`
  const cableLabel =
    bom.input.cableType === 'DAC'
      ? 'DAC'
      : bom.input.cableType === 'AOC'
        ? 'AOC'
        : 'Fiber'

  // Switches -- Access, Aggregation, Core, OOB
  rows.push(['Switch', bom.input.accessModel, 'Access', String(bom.accessSwitches), 'each', serverSpeed, ''])
  rows.push(['Switch', bom.input.aggregationModel, 'Aggregation', String(bom.aggregationSwitches), 'each', `${aggregation.downlinkSpeedGbE}G`, ''])
  rows.push(['Switch', bom.input.coreModel, 'Core', String(coresToOrder(bom)), 'each', `${SWITCH_CATALOG[bom.input.coreModel].downlinkSpeedGbE}G`, bom.input.existingCoreDeployed ? 'existing' : ''])
  rows.push(['Switch', 'S3248T-ON', 'OOB', String(bom.oobSwitches), 'each', '1G', ''])

  // Border leaf (optional)
  if (bom.borderLeafSwitches > 0) {
    rows.push(['Switch', bom.input.borderLeafModel, 'Border Leaf', String(bom.borderLeafSwitches), 'each', '100G', ''])
  }

  // Cables
  rows.push([
    'Cable',
    'Server-Access',
    'Server-Access',
    String(bom.serverAccessCables),
    'each',
    serverSpeed,
    cableLabel,
  ])
  rows.push([
    'Cable',
    'Access-Aggr',
    'Access-Aggr',
    String(bom.accessAggrCables),
    'each',
    accessUplink,
    cableLabel,
  ])
  rows.push([
    'Cable',
    'Aggr-Core',
    'Aggr-Core',
    String(bom.aggrCoreCables),
    'each',
    aggregationUplink,
    cableLabel,
  ])
  rows.push([
    'Cable',
    'Server-OOB',
    'Server-OOB',
    String(bom.serverOobCables),
    'each',
    '1G',
    'RJ45',
  ])
  rows.push([
    'Cable',
    'VLT Interconnect',
    'VLT',
    String(bom.vltCables),
    'each',
    '100G',
    'QSFP28-DD',
  ])

  if (bom.borderLeafCables > 0) {
    rows.push(['Cable', 'Border Leaf', 'Border Leaf', String(bom.borderLeafCables), 'each', '100G', cableLabel])
  }

  // Transceivers (only for fiber -- DAC/AOC are integrated)
  if (bom.sfp28Count > 0) {
    rows.push([
      'Transceiver',
      'SFP28',
      'Server-Access',
      String(bom.sfp28Count),
      'each',
      '25G',
      '',
    ])
  }
  if (bom.qsfp28Count > 0) {
    rows.push([
      'Transceiver',
      'QSFP28',
      'Inter-Tier',
      String(bom.qsfp28Count),
      'each',
      '100G',
      '',
    ])
  }
  if (bom.qsfp56ddCount > 0) {
    rows.push([
      'Transceiver',
      'QSFP56-DD',
      'Inter-Tier',
      String(bom.qsfp56ddCount),
      'each',
      '400G',
      '',
    ])
  }

  // Cable schedule (optional — only when bom.cableSchedule is present)
  if (bom.cableSchedule) {
    rows.push(['Section', 'Cable Schedule', '', '', '', '', ''])
    rows.push([
      'Cable Schedule',
      'Server-Access',
      'Server-Access',
      String(bom.serverAccessCables),
      'each',
      serverSpeed,
      'SKU: ' + cableLengthText(bom.cableSchedule.serverAccessSkuM),
    ])
    rows.push([
      'Cable Schedule',
      'Access-Aggr',
      'Access-Aggr',
      String(bom.accessAggrCables),
      'each',
      accessUplink,
      'SKU: ' + cableLengthText(bom.cableSchedule.accessAggregationSkuM),
    ])
    rows.push([
      'Cable Schedule',
      'Aggr-Core',
      'Aggr-Core',
      String(bom.aggrCoreCables),
      'each',
      aggregationUplink,
      'SKU: ' + cableLengthText(bom.cableSchedule.aggregationCoreSkuM),
    ])
    if (bom.borderLeafCables > 0) {
      rows.push([
        'Cable Schedule',
        'Border Leaf',
        'Border Leaf',
        String(bom.borderLeafCables),
        'each',
        '100G',
        'SKU: ' + cableLengthText(bom.cableSchedule.accessAggregationSkuM),
      ])
    }
  }

  // Violation notes
  for (const v of bom.violations) {
    if (v.code === 'AGGREGATION_CAPACITY_EXCEEDED') {
      rows.push([
        'Note',
        '',
        'Aggregation',
        '',
        '',
        '',
        `Aggregation Capacity Exceeded: ${v.accessUplinks} access uplinks exceed ${v.aggrDownlinks} aggregation downlinks`,
      ])
    } else if (v.code === 'CORE_CAPACITY_EXCEEDED') {
      rows.push([
        'Note',
        '',
        'Core',
        '',
        '',
        '',
        `Core Capacity Exceeded: ${v.aggrUplinks} aggregation uplinks exceed ${v.coreDownlinks} core downlinks`,
      ])
    } else if (v.code === 'UPLINK_PORT_SATURATION') {
      rows.push([
        'Note',
        '',
        '',
        '',
        '',
        '',
        `Uplink Port Saturation: ${v.required} 100G ports needed (uplinks plus VLT), ${v.available} available`,
      ])
    } else if (v.code === 'ACCESS_PORT_SATURATION') {
      rows.push([
        'Note',
        '',
        'Access',
        '',
        '',
        '',
        `Access Port Saturation: ${v.required} ports required, ${v.available} available`,
      ])
    } else if (v.code === 'OOB_PORT_SATURATION') {
      rows.push([
        'Note',
        '',
        'OOB',
        '',
        '',
        '',
        `OOB Port Saturation: ${v.required} ports required, ${v.available} available`,
      ])
    } else if (v.code === 'DAC_DISTANCE_ADVISORY') {
      rows.push([
        'Note',
        '',
        '',
        '',
        '',
        '',
        `DAC Distance Advisory: ${v.computedDistanceM.toFixed(1)}m computed run exceeds ${v.dacLimitM}m DAC limit`,
      ])
    } else if (v.code === 'AOC_DISTANCE_ADVISORY') {
      rows.push(['Note', '', '', '', '', '', `AOC Distance Advisory: ${v.computedDistanceM}m cable exceeds the ${v.aocLimitM}m AOC reach`])
    } else if (v.code === 'SERVER_SPEED_MISMATCH') {
      rows.push(['Note', '', 'Server', '', '', '', `Server Speed Mismatch: ${v.selectedGbE}G servers selected, but ${v.model} ports run at ${v.actualGbE}G`])
    } else if (v.code === 'RACK_CAPACITY_EXCEEDED') {
      rows.push([
        'Note',
        '',
        'Rack',
        '',
        '',
        '',
        `Rack Capacity Exceeded: rack ${v.rackNumber} uses ${v.usedU}U of ${v.totalU}U`,
      ])
    }
  }

  return rows.map((row) => row.map(wrapCsvValue).join(','))
}

/**
 * Builds a CSV string with UTF-8 BOM prefix for Excel compatibility.
 * Line endings use CRLF per RFC 4180.
 */
export function buildThreeTierCsvString(bom: ThreeTierBOM): string {
  const BOM_CHAR = '\uFEFF'
  const header = 'Category,Model / Type,Role,Quantity,Unit,Connectivity,Notes'
  const rows = buildThreeTierCsvRows(bom)
  return BOM_CHAR + '\r\n' + [header, ...rows].join('\r\n')
}

/**
 * Triggers a browser download of the three-tier BOM as a CSV file.
 */
export function downloadThreeTierBomCsv(bom: ThreeTierBOM): void {
  downloadCsv(buildThreeTierCsvString(bom), 'netstack-three-tier-bom.csv')
}
