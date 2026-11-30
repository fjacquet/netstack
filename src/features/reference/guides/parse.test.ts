import { describe, expect, it } from 'vitest'
import { parseGuide } from './parse'

describe('parseGuide when-lines', () => {
  it('keeps a bold-id list after a specs block as prose', () => {
    const parts = parseGuide('## A\n\n```netstack\nspecs ethernet-all\n```\n\n- **S5248F-ON**: stays prose\n')[0].parts
    expect(parts[0]).toMatchObject({ type: 'block', when: {} })
    expect(parts[1]).toMatchObject({ type: 'md' })
    expect(JSON.stringify(parts[1])).toContain('S5248F-ON')
  })
  it('reads the list after a models block', () => {
    const parts = parseGuide('## A\n\n```netstack\nmodels ethernet-oob\n```\n\n- **S3248T-ON**: x\n')[0].parts
    expect(parts).toHaveLength(1)
    expect(parts[0]).toMatchObject({ when: { 'S3248T-ON': 'x' } })
  })
})
