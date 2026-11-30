import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast'

describe('contrastRatio', () => {
  it('white vs black is 21', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1)
  })
  it('identical colours give 1', () => {
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1)
  })
  it('HSL triplet matches its hex equivalent', () => {
    // #7c3aed = 262.1 83.3% 57.8%
    expect(Math.abs(contrastRatio('262.1 83.3% 57.8%', '#ffffff') - contrastRatio('#7c3aed', '#ffffff'))).toBeLessThan(0.01)
  })
})
