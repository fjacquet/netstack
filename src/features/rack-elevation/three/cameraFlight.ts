import { MathUtils, Spherical, Vector3 } from 'three'

export type CameraView = { position: Vector3; target: Vector3 }

/**
 * Camera at `t` (0 to 1) between two views, turning around the target instead of cutting straight
 * through the racks. The more it turns, the higher it climbs: front to back goes over the row.
 */
export function flightAt(from: CameraView, to: CameraView, t: number): CameraView {
  const a = new Spherical().setFromVector3(from.position.clone().sub(from.target))
  const b = new Spherical().setFromVector3(to.position.clone().sub(to.target))
  const turn = MathUtils.euclideanModulo(b.theta - a.theta + Math.PI, 2 * Math.PI) - Math.PI
  const climb = Math.sin(Math.PI * t) * (Math.abs(turn) / Math.PI)
  const phi = MathUtils.lerp(a.phi, b.phi, t) - climb * 1.1
  const target = from.target.clone().lerp(to.target, t)
  const offset = new Spherical(MathUtils.lerp(a.radius, b.radius, t), Math.max(0.1, phi), a.theta + turn * t)
  return { target, position: new Vector3().setFromSpherical(offset).add(target) }
}
