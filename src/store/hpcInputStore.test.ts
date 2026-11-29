import { describe, it, expect, beforeEach } from 'vitest'
import { mergeHPCInput, parseHPCProfileInput, useHPCInputStore } from './hpcInputStore'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { useHPCResultStore } from './hpcResultStore'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { HPCSizingInputSchema, type HPCSizingInput } from '@/domain/schemas/hpc-input'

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
    expect(parsed?.targetNodes).toBe(512)
    expect(parsed?.compute.forceUfm).toBe(false)
    expect(parsed?.frontend).toEqual(DEFAULT_HPC_INPUT.frontend)
  })

  it('accepts a missing planes field and rejects an unsupported count', () => {
    expect(parseHPCProfileInput({ compute: DEFAULT_HPC_INPUT.compute })?.compute.planes).toBeUndefined()
    expect(parseHPCProfileInput({ compute: { ...DEFAULT_HPC_INPUT.compute, planes: 3 } })).toBeNull()
  })

  it('returns null on an unknown model id', () => {
    expect(parseHPCProfileInput({ compute: { leafModel: 'GONE-9000' } })).toBeNull()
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

describe('rehydrate merge', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('falls back to defaults on an unknown leafModel and still computes the BOM', () => {
    const merge = useHPCInputStore.persist.getOptions().merge!
    const merged = merge({ input: { compute: { leafModel: 'GONE-9000' } } }, useHPCInputStore.getState())
    useHPCInputStore.setState(merged as never)
    expect(useHPCInputStore.getState().input).toEqual(DEFAULT_HPC_INPUT)
    expect(useHPCResultStore.getState().bom).not.toBeNull()
  })
})

describe('v1 -> v2 migration', () => {
  const { linkSpeedGbps: _drop, ...legacyCompute } = DEFAULT_HPC_INPUT.compute
  const v1 = (compute: object) => ({ input: { ...DEFAULT_HPC_INPUT, compute } })
  const migrate = (state: unknown) => useHPCInputStore.persist.getOptions().migrate!(state, 1) as { input: HPCSizingInput }

  it('persists as version 2', () => {
    expect(useHPCInputStore.persist.getOptions().version).toBe(2)
  })

  it('gives a v1 fabric the fastest speed its NIC, leaf and spine all run', () => {
    expect(migrate(v1(legacyCompute)).input.compute.linkSpeedGbps).toBe(400)
    const cx8 = migrate(v1({ ...legacyCompute, nicModel: 'CX8-C8180', leafModel: 'Q3400-RA', spineModel: 'Q3400-RA' }))
    expect(cx8.input.compute.linkSpeedGbps).toBe(800)
    expect(migrate(v1({ ...legacyCompute, nicModel: 'CX8-C8180' })).input.compute.linkSpeedGbps).toBe(400)
  })

  it('keeps v1 models and surfaces a tech mismatch as a violation', () => {
    const m = migrate(v1({ ...legacyCompute, tech: 'ethernet' })).input
    expect(m.compute).toMatchObject({ tech: 'ethernet', leafModel: 'QM9700', nicModel: 'CX7-OSFP' })
    expect(calculateHPCBOM(m).violations.map((v) => v.code)).toContain('HPC_SWITCH_TECH_MISMATCH')
  })

  it('falls back to the NIC fastest mode when no speed is common', () => {
    const m = migrate(v1({ ...legacyCompute, nicModel: 'CX8-C8180', leafModel: 'SB7800', spineModel: 'SB7800' })).input
    expect(m.compute.linkSpeedGbps).toBe(800)
  })

  it('migrates the storage fabric too and parses profiles the same way', () => {
    const { linkSpeedGbps: _s, ...s } = DEFAULT_HPC_INPUT.compute
    const parsed = parseHPCProfileInput({ ...DEFAULT_HPC_INPUT, compute: legacyCompute, storage: { ...s, nicModel: 'CX8-C8180', leafModel: 'Q3400-RA', spineModel: 'Q3400-RA' } })
    expect(parsed?.compute.linkSpeedGbps).toBe(400)
    expect(parsed?.storage?.linkSpeedGbps).toBe(800)
    expect(parsed?.storage?.leafModel).toBe('Q3400-RA')
  })
})
