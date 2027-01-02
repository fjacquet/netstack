import { describe, it, expect } from 'vitest'
import type { RackDevice } from '../types'
import { dropDevice, stepDevice } from './moveDevice'

const device = (id: string, uSlot: number, uHeight: number): RackDevice => ({
  id, uSlot, uHeight, model: '', role: 'leaf', label: id, usedPorts: 0, totalPorts: 0,
})
const slotsOf = (devices: RackDevice[] | null) => devices && Object.fromEntries(devices.map((d) => [d.id, d.uSlot]))

describe('stepDevice', () => {
  const pair = [device('oob', 38, 1), device('b', 39, 2), device('a', 41, 2)]

  it('swaps two 2U neighbours without overlap', () => {
    expect(slotsOf(stepDevice(pair, 'a', 'down', 42))).toEqual({ oob: 38, b: 41, a: 39 })
    expect(slotsOf(stepDevice(pair, 'b', 'up', 42))).toEqual({ oob: 38, b: 41, a: 39 })
  })

  it('swaps neighbours of different heights', () => {
    expect(slotsOf(stepDevice(pair, 'b', 'down', 42))).toEqual({ oob: 40, b: 38, a: 41 })
    expect(slotsOf(stepDevice(pair, 'oob', 'up', 42))).toEqual({ oob: 40, b: 38, a: 41 })
  })

  it('moves one slot into free space, and stops at the rack edges', () => {
    expect(slotsOf(stepDevice([device('a', 5, 2)], 'a', 'up', 42))).toEqual({ a: 6 })
    expect(stepDevice([device('a', 41, 2)], 'a', 'up', 42)).toBeNull()
    expect(stepDevice([device('a', 1, 2)], 'a', 'down', 42)).toBeNull()
  })
})

describe('dropDevice', () => {
  const devices = [device('b', 10, 2), device('a', 20, 2)]

  it('refuses a slot covered by another device, or beyond the rack', () => {
    expect(dropDevice(devices, 'a', 11, 42)).toBeNull()
    expect(dropDevice(devices, 'a', 9, 42)).toBeNull()
    expect(dropDevice(devices, 'a', 42, 42)).toBeNull()
  })

  it('accepts free space, including slots the device already covers', () => {
    expect(slotsOf(dropDevice(devices, 'a', 12, 42))).toEqual({ b: 10, a: 12 })
    expect(slotsOf(dropDevice(devices, 'a', 21, 42))).toEqual({ b: 10, a: 21 })
  })
})
