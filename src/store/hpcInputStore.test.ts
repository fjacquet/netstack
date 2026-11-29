import { describe, it, expect, beforeEach } from 'vitest'
import { mergeHPCInput, parseHPCProfileInput, useHPCInputStore } from './hpcInputStore'
import { useHPCResultStore } from './hpcResultStore'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { HPCSizingInputSchema } from '@/domain/schemas/hpc-input'

describe('mergeHPCInput', () => {
  it('merges partial nested persisted state over defaults', () => {
    const merged = mergeHPCInput({ input: { targetNodes: 64, compute: { nicsPerNode: 2 } } })
    expect(merged.targetNodes).toBe(64)
    expect(merged.compute.nicsPerNode).toBe(2)
    expect(merged.compute.leafModel).toBe('QM9700')
    expect(merged.compute.forceUfm).toBe(false)
    expect(merged.storage).toBeNull()
    expect(HPCSizingInputSchema.safeParse(merged).success).toBe(true)
  })

  it('returns defaults for undefined', () => {
    expect(mergeHPCInput(undefined)).toEqual(DEFAULT_HPC_INPUT)
  })
})

describe('useHPCInputStore', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('recomputes the result store when quoteNodes changes', () => {
    useHPCInputStore.getState().setInput({ quoteNodes: 512 })
    expect(useHPCResultStore.getState().bom?.compute?.toOrder.leafs).toBe(16)
  })
})

describe('parseHPCProfileInput', () => {
  it('fills fields missing from a legacy profile', () => {
    const legacy = { targetNodes: 512, compute: { ...DEFAULT_HPC_INPUT.compute, forceUfm: undefined } }
    const parsed = parseHPCProfileInput(legacy)
    expect(parsed.targetNodes).toBe(512)
    expect(parsed.compute.forceUfm).toBe(false)
    expect(parsed.frontend).toEqual(DEFAULT_HPC_INPUT.frontend)
  })

  it('falls back to defaults on an unknown model id', () => {
    expect(parseHPCProfileInput({ compute: { leafModel: 'GONE-9000' } })).toEqual(DEFAULT_HPC_INPUT)
  })
})

describe('result store on invalid input', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('clears the BOM instead of keeping a stale one', () => {
    expect(useHPCResultStore.getState().bom).not.toBeNull()
    useHPCInputStore.getState().setInput({
      compute: { ...DEFAULT_HPC_INPUT.compute, leafModel: 'GONE-9000' as never },
    })
    expect(useHPCResultStore.getState().bom).toBeNull()
  })
})
