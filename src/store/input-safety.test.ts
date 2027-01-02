/** Stored and typed values that are out of range, in the three form-based modes. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults'

const save = (key: string, version: number, input: unknown) =>
  localStorage.setItem(key, JSON.stringify({ state: { input }, version }))

describe('input safety', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('typed numbers are clamped before they reach the engine', async () => {
    const { useInputStore } = await import('./inputStore')
    const { useResultStore } = await import('./resultStore')
    useInputStore.getState().setInput({ racks: [{ serverCount: -5 }] })
    expect(useInputStore.getState().input.racks).toEqual([{ serverCount: 0 }])
    expect(useResultStore.getState().bom?.serverLeafCables).toBe(0)
  })

  it('a stored number out of range is corrected and the racks are kept', async () => {
    save('netstack-input', 9, { ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 7 }, { serverCount: -1 }] })
    const { useInputStore } = await import('./inputStore')
    expect(useInputStore.getState().input.racks).toEqual([{ serverCount: 7 }, { serverCount: 0 }])
  })

  it.each([
    ['version 6, one total', 6, { totalServers: 100, serversPerRack: 40, leafModel: 'S5224F-ON' }, [40, 40, 20]],
    ['version 8, before rack distances', 8, { racks: [{ serverCount: 40 }], leafModel: 'S5224F-ON' }, [40]],
  ])('input stored by an older release is kept (%s)', async (_n, version, input, servers) => {
    save('netstack-input', version, input)
    const { useInputStore } = await import('./inputStore')
    const state = useInputStore.getState().input
    expect(state.racks.map((r) => r.serverCount)).toEqual(servers)
    expect(state).toMatchObject({ leafModel: 'S5224F-ON', rackPitchMm: 600 })
  })

  it('unreadable stored input falls back to defaults', async () => {
    save('netstack-fc-input', 1, { fcSwitchModel: 'G620' })
    save('netstack-converged-input', 1, { leafModel: 'nope' })
    const { useFCInputStore } = await import('./fcInputStore')
    const { useConvergedInputStore } = await import('./convergedInputStore')
    expect(useFCInputStore.getState().input.fcSwitchModel).toBe('G720')
    expect(useConvergedInputStore.getState().input.leafModel).toBe('S5248F-ON')
  })

  it.each([
    ['./inputStore', 'useInputStore', './resultStore', 'useResultStore', 'leafModel'],
    ['./fcInputStore', 'useFCInputStore', './fcResultStore', 'useFCResultStore', 'fcSwitchModel'],
    ['./convergedInputStore', 'useConvergedInputStore', './convergedResultStore', 'useConvergedResultStore', 'leafModel'],
  ])('a failing engine clears the result instead of leaving an old one (%s)', async (inPath, inName, outPath, outName, field) => {
    const input = (await import(/* @vite-ignore */ inPath))[inName]
    const result = (await import(/* @vite-ignore */ outPath))[outName]
    expect(result.getState().bom).not.toBeNull()
    input.setState({ input: { ...input.getState().input, [field]: 'unknown' } })
    expect(result.getState().bom).toBeNull()
    expect(result.getState().violations).toEqual([])
  })
})
