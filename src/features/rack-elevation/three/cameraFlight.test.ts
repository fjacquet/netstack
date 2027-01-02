import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { flightAt } from './cameraFlight'

const view = (x: number, z: number, side: 1 | -1) => {
  const target = new Vector3(x, 1, z)
  return { target, position: target.clone().add(new Vector3(0.3, 0.07, side).normalize().multiplyScalar(3.6)) }
}
/** Cabinets and tray of a row of 12 racks standing at z = 0 */
const insideRow = (p: Vector3) => Math.abs(p.x) < 3.8 && Math.abs(p.z) < 0.55 && p.y < 2.5

describe('flightAt', () => {
  it('starts and ends exactly on the two views', () => {
    const [from, to] = [view(0, 0.5, 1), view(0.62, -0.5, -1)]
    expect(flightAt(from, to, 0).position.distanceTo(from.position)).toBeLessThan(1e-6)
    expect(flightAt(from, to, 1).position.distanceTo(to.position)).toBeLessThan(1e-6)
    expect(flightAt(from, to, 1).target.distanceTo(to.target)).toBeLessThan(1e-6)
  })

  it('goes over the row, not through the cabinets, between front and back', () => {
    for (const x of [-3.4, 0, 3.4]) {
      for (const [a, b] of [[1, -1], [-1, 1]] as const) {
        for (let t = 0; t <= 1; t += 0.02) expect(insideRow(flightAt(view(x, 0, a), view(x, 0, b), t).position)).toBe(false)
      }
    }
  })

  it('stays level between two racks seen from the same side', () => {
    const middle = flightAt(view(0, 0, 1), view(3, 0, 1), 0.5).position
    expect(middle.y).toBeCloseTo(view(0, 0, 1).position.y, 1)
  })
})
