/**
 * Manual rack moves. Devices occupy uSlot .. uSlot + uHeight - 1, so every check uses the whole
 * range; a move that would overlap or leave the rack returns null.
 */
import type { RackDevice } from '../types'

const covers = (d: RackDevice, slot: number): boolean => slot >= d.uSlot && slot < d.uSlot + d.uHeight

const place = (devices: RackDevice[], slots: Record<string, number>): RackDevice[] =>
  devices.map((d) => (d.id in slots ? { ...d, uSlot: slots[d.id] } : d))

/** One step up or down: into free space by one slot, or swapping with the neighbour in the way. */
export function stepDevice(
  devices: RackDevice[], id: string, direction: 'up' | 'down', rackUnits: number,
): RackDevice[] | null {
  const device = devices.find((d) => d.id === id)
  if (!device) return null
  const nextSlot = direction === 'up' ? device.uSlot + device.uHeight : device.uSlot - 1
  if (nextSlot < 1 || nextSlot > rackUnits) return null
  const neighbour = devices.find((d) => covers(d, nextSlot))
  if (!neighbour) return place(devices, { [id]: device.uSlot + (direction === 'up' ? 1 : -1) })
  return direction === 'up'
    ? place(devices, { [neighbour.id]: device.uSlot, [id]: device.uSlot + neighbour.uHeight })
    : place(devices, { [id]: neighbour.uSlot, [neighbour.id]: neighbour.uSlot + device.uHeight })
}

/** Drop a device with its bottom at `slot`. */
export function dropDevice(
  devices: RackDevice[], id: string, slot: number, rackUnits: number,
): RackDevice[] | null {
  const device = devices.find((d) => d.id === id)
  if (!device || device.uSlot === slot) return null
  const top = slot + device.uHeight - 1
  const blocked = devices.some((d) => d.id !== id && d.uSlot <= top && d.uSlot + d.uHeight - 1 >= slot)
  return slot < 1 || top > rackUnits || blocked ? null : place(devices, { [id]: slot })
}
