import { describe, it, expect, beforeEach } from 'vitest'
import { useHPCInputStore } from './hpcInputStore'
import { useHPCResultStore } from './hpcResultStore'

describe('useHPCResultStore', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('exposes bom, violations and advisories for the default input', () => {
    const { bom, violations, advisories } = useHPCResultStore.getState()
    expect(bom).not.toBeNull()
    expect(violations).toBe(bom?.violations)
    expect(advisories).toBe(bom?.advisories)
  })
})
