import { describe, expect, it } from 'vitest'
import { TOPOLOGY_CAPTURE_BG } from './captureTopologyPng'

describe('captureTopologyPng', () => {
  it('captures on white so PDF export is theme independent', () => {
    expect(TOPOLOGY_CAPTURE_BG).toBe('#ffffff')
  })
})
