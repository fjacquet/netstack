import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('rackViewStore', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('3D is off until someone turns it on, then remembered', async () => {
    const first = (await import('./rackViewStore')).useRackViewStore
    expect(first.getState().is3D).toBe(false)
    first.getState().setIs3D(true)
    vi.resetModules()
    const again = (await import('./rackViewStore')).useRackViewStore
    expect(again).not.toBe(first)
    expect(again.getState().is3D).toBe(true)
  })
})
