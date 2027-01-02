import { downloadCsv } from '@/lib/downloadBlob'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { cableLengthText } from './cableLengthText'
import { spinesToOrder } from '@/domain/engine/to-order'
import type { NetworkBOM } from '@/domain/schemas/bom'

/**
 * Wraps a CSV value in double quotes if it contains commas, double quotes, or newlines.
 * Internal double quotes are escaped by doubling them.
 */
export function wrapCsvValue(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return '"' + value.replace(/"/g, '""') + '"'
  }
  return value
}

export function buildCsvRows(bom: NetworkBOM): string[] {
  const rows: string[][] = []
  const leaf = SWITCH_CATALOG[bom.input.leafModel]
  const spine = SWITCH_CATALOG[bom.input.spineModel]
  const serverSpeed = `${leaf.downlinkSpeedGbE}G`
  const uplinkSpeed = `${leaf.uplinkSpeedGbE}G`
  const cableLabel =
    bom.input.cableType === 'DAC'
      ? 'DAC'
      : bom.input.cableType === 'AOC'
        ? 'AOC'
        : 'Fiber'

  // Switches
  rows.push(['Switch', bom.input.leafModel, 'Leaf', String(bom.leafSwitches), 'each', serverSpeed, ''])
  rows.push(['Switch', 'S5232F-ON', 'Spine', String(spinesToOrder(bom)), 'each', `${spine.downlinkSpeedGbE}G`, bom.input.existingSpinesDeployed ? 'existing' : ''])
  rows.push(['Switch', 'S3248T-ON', 'OOB', String(bom.oobSwitches), 'each', '1G', ''])

  if (bom.borderLeafSwitches > 0 && bom.input.borderLeafModel !== 'none') {
    const speed = `${SWITCH_CATALOG[bom.input.borderLeafModel].uplinkSpeedGbE}G`
    rows.push(['Switch', bom.input.borderLeafModel, 'Border Leaf', String(bom.borderLeafSwitches), 'each', speed, ''])
  }

  // Cables
  rows.push([
    'Cable',
    'Leaf-Spine',
    'Leaf-Spine',
    String(bom.leafSpineCables),
    'each',
    uplinkSpeed,
    cableLabel,
  ])
  rows.push([
    'Cable',
    'Server-Leaf',
    'Server-Leaf',
    String(bom.serverLeafCables),
    'each',
    serverSpeed,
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

  // Transceivers (only for fiber — DAC/AOC are integrated)
  if (bom.sfp28Count > 0) {
    rows.push([
      'Transceiver',
      'SFP28',
      'Server-Leaf',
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
      'Leaf-Spine',
      String(bom.qsfp28Count),
      'each',
      '100G',
      '',
    ])
  }

  // Cable schedule (optional — only when bom.cableSchedule is present)
  if (bom.cableSchedule) {
    rows.push(['Section', 'Cable Schedule', '', '', '', '', ''])
    rows.push([
      'Cable Schedule',
      'Server-Leaf',
      'Server-Leaf',
      String(bom.serverLeafCables),
      'each',
      serverSpeed,
      'SKU: ' + cableLengthText(bom.cableSchedule.serverLeafSkuM),
    ])
    rows.push([
      'Cable Schedule',
      'Leaf-Spine',
      'Leaf-Spine',
      String(bom.leafSpineCables),
      'each',
      uplinkSpeed,
      'SKU: ' + cableLengthText(bom.cableSchedule.leafSpineSkuM),
    ])
    rows.push([
      'Cable Schedule',
      'VLT',
      'VLT',
      String(bom.vltCables),
      'each',
      '100G',
      'SKU: ' + cableLengthText(bom.cableSchedule.vltSkuM),
    ])
    if (bom.borderLeafCables > 0) {
      rows.push([
        'Cable Schedule',
        'Border Leaf',
        'Border Leaf',
        String(bom.borderLeafCables),
        'each',
        '100G',
        'SKU: ' + cableLengthText(bom.cableSchedule.leafSpineSkuM),
      ])
    }
  }

  // Violation notes as informational rows
  for (const v of bom.violations) {
    if (v.code === 'LEAF_PORT_SATURATION') {
      rows.push([
        'Note',
        '',
        'Leaf',
        '',
        '',
        '',
        `Leaf Port Saturation: ${v.required} ports required, ${v.available} available`,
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
    } else if (v.code === 'SPINE_CAPACITY_EXCEEDED') {
      rows.push([
        'Note',
        '',
        'Spine',
        '',
        '',
        '',
        `Spine Capacity Exceeded: ${v.leafCount} leafs and border leafs exceed ${v.maxLeafs} port capacity`,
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
 * The BOM character is on its own first "line" (index 0 after split by \r\n),
 * followed by the header row (index 1) and data rows.
 * Line endings use CRLF per RFC 4180.
 */
export function buildCsvString(bom: NetworkBOM): string {
  const BOM_CHAR = '\uFEFF'
  const header = 'Category,Model / Type,Role,Quantity,Unit,Connectivity,Notes'
  const rows = buildCsvRows(bom)
  return BOM_CHAR + '\r\n' + [header, ...rows].join('\r\n')
}

/**
 * Triggers a browser download of the BOM as a CSV file.
 * Includes UTF-8 BOM for Excel compatibility.
 */
export function downloadBomCsv(bom: NetworkBOM): void {
  downloadCsv(buildCsvString(bom), 'netstack-bom.csv')
}
