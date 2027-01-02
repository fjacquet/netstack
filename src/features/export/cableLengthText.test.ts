import { describe, it, expect } from 'vitest'
import { calculateBOM } from '@/domain/engine/sizing'
import { calculateThreeTierBOM } from '@/domain/engine/three-tier-sizing'
import { DEFAULT_ETH_INPUT, DEFAULT_THREE_TIER_INPUT } from '@/domain/schemas/defaults'
import { buildCsvRows } from './exportCsv'
import { buildThreeTierCsvRows } from './exportThreeTierCsv'
import { cableLengthText } from './cableLengthText'

const far = { cableType: 'fiber', racksAdjacent: false, patchPanelDistanceM: 50 } as const

describe('cable lengths over 10 m', () => {
  it('standard lengths stay bare, longer ones say to measure', () => {
    expect(cableLengthText(10)).toBe('10m')
    expect(cableLengthText(120)).toBe('120m (over 10 m: measure on site)')
  })

  it('both CSV schedules carry the real length', () => {
    const clos = buildCsvRows(calculateBOM({ ...DEFAULT_ETH_INPUT, ...far }))
    expect(clos.find((r) => r.startsWith('Cable Schedule,Leaf-Spine'))).toMatch(/SKU: 120m \(over 10 m: measure on site\)$/)
    const tt = buildThreeTierCsvRows(calculateThreeTierBOM({ ...DEFAULT_THREE_TIER_INPUT, ...far }))
    expect(tt.find((r) => r.startsWith('Cable Schedule,Access-Aggr'))).toMatch(/SKU: 120m \(over 10 m: measure on site\)$/)
  })
})
