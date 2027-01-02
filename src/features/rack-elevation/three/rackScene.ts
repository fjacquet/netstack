/**
 * Three.js scene of the rack row. Repeated parts are instanced and frames are drawn on demand,
 * so a 200-rack design stays fluid. Units are metres; racks face +z.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ROLE_OF } from '@/lib/roleStyle'
import type { RackDevice } from '../types'
import { drawFace, drawPlate, faceKey } from './deviceFace'
import { type Rack, floorPositions, rowsInFrontLimit } from './rackRow'

const U = 0.04445
const RACK_W = 0.6
const RACK_D = 1.07
const PITCH = 0.62
const PLINTH = 0.08
const HEADER = 0.13
const FACE_W = 0.4826
/** Front of the devices, slightly behind the cabinet front */
const FACE_Z = RACK_D / 2 - 0.06

export type Hover = { x: number; y: number; device: RackDevice; rack: Rack }
export type SceneOptions = {
  dark: boolean
  reducedMotion: boolean
  plateText: (rack: Rack) => string
  onPick: (key: string) => void
  onHover: (hover: Hover | null) => void
  /** The graphics context came back after a loss: this scene must be replaced */
  onRestored: () => void
}
export type RackScene = {
  setRacks: (racks: Rack[]) => void
  /** Move the camera in front of a rack, or back to the whole row with null */
  focus: (key: string | null) => void
  dispose: () => void
}

const rackHeight = (r: Rack) => PLINTH + r.rackU * U + HEADER

/** Role colour from the app's CSS variables, e.g. `262.1 83.3% 57.8%`. */
function roleColor(role: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--role-${ROLE_OF[role] ?? 'server'}`).trim()
  return value ? `hsl(${value.split(/\s+/).join(', ')})` : '#6366f1'
}

/** Throws when the browser has no WebGL. */
export function createRackScene(host: HTMLElement, options: SceneOptions): RackScene {
  const { dark, reducedMotion } = options
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = dark ? 1 : 1.15
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false // nothing moves but the camera
  renderer.localClippingEnabled = true
  renderer.domElement.style.display = 'block'
  host.append(renderer.domElement)

  // Cuts the rows standing between the camera and a focused back-row rack; the floor stays
  const inFront = new THREE.Plane(new THREE.Vector3(0, 0, -1), Number.MAX_SAFE_INTEGER)
  const clippingPlanes = [inFront]

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = dark ? 0.8 : 0.85

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 400)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = !reducedMotion
  controls.maxPolarAngle = Math.PI / 2 - 0.03
  controls.minDistance = 0.5

  const key = new THREE.DirectionalLight('#ffffff', dark ? 2 : 2.4)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.02
  scene.add(key, key.target)

  // ── Content, rebuilt on every design change ──────────────────────────────
  const content = new THREE.Group()
  scene.add(content)
  let owned: { dispose: () => void }[] = []
  let racks: Rack[] = []
  let centers: THREE.Vector3[] = []
  /** Instance → rack index, and device when the mesh holds devices */
  const lookup = new Map<THREE.Object3D, { rack: number; device?: RackDevice }[]>()

  const own = <T extends { dispose: () => void }>(resource: T): T => {
    owned.push(resource)
    return resource
  }
  const texture = (source: HTMLCanvasElement) => {
    const t = own(new THREE.CanvasTexture(source))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return t
  }

  function clear() {
    content.clear()
    lookup.clear()
    for (const o of owned) o.dispose()
    owned = []
  }

  function instanced(
    geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[],
    items: { matrix: THREE.Matrix4; rack: number; device?: RackDevice }[],
  ) {
    const mesh = own(new THREE.InstancedMesh(geometry, material, items.length))
    items.forEach((item, i) => mesh.setMatrixAt(i, item.matrix))
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    lookup.set(mesh, items)
    content.add(mesh)
  }

  function buildCabinets(box: THREE.BoxGeometry) {
    const steel = own(new THREE.MeshStandardMaterial({ color: dark ? '#3a4154' : '#2c3242', metalness: 0.55, roughness: 0.38, clippingPlanes }))
    const inner = own(new THREE.MeshStandardMaterial({ color: '#0b0d12', metalness: 0.2, roughness: 0.9, clippingPlanes }))
    const part = (i: number, x: number, y: number, z: number, w: number, h: number, d: number) => ({
      rack: i,
      matrix: new THREE.Matrix4().makeScale(w, h, d).setPosition(centers[i].x + x, y, centers[i].z + z),
    })
    const shell = racks.flatMap((r, i) => {
      const H = rackHeight(r)
      const side = RACK_W / 2 - 0.0125
      return [
        part(i, 0, PLINTH / 2, 0, RACK_W, PLINTH, RACK_D),
        part(i, 0, H - HEADER / 2, 0, RACK_W, HEADER, RACK_D),
        part(i, -side, H / 2, 0, 0.025, H, RACK_D),
        part(i, side, H / 2, 0, 0.025, H, RACK_D),
        // Mounting rails on both sides of the devices
        part(i, -FACE_W / 2 - 0.012, H / 2, FACE_Z - 0.02, 0.022, H, 0.02),
        part(i, FACE_W / 2 + 0.012, H / 2, FACE_Z - 0.02, 0.022, H, 0.02),
      ]
    })
    instanced(box, steel, shell)
    instanced(box, inner, racks.map((r, i) => part(i, 0, rackHeight(r) / 2, -RACK_D / 2 + 0.01, RACK_W - 0.02, rackHeight(r), 0.02)))

    const plate = own(new THREE.PlaneGeometry(RACK_W * 0.9, RACK_W * 0.15))
    racks.forEach((r, i) => {
      const map = texture(drawPlate(options.plateText(r), racks.length > 40 ? 256 : 768))
      const mesh = new THREE.Mesh(plate, own(new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, clippingPlanes })))
      mesh.position.set(centers[i].x, rackHeight(r) - HEADER / 2, centers[i].z + RACK_D / 2 + 0.002)
      content.add(mesh)
    })
  }

  function buildDevices(box: THREE.BoxGeometry) {
    const metal = own(new THREE.MeshStandardMaterial({ color: '#3a404d', metalness: 0.7, roughness: 0.45, clippingPlanes }))
    const groups = new Map<string, { sample: RackDevice; items: { matrix: THREE.Matrix4; rack: number; device: RackDevice }[] }>()
    racks.forEach((r, i) => {
      for (const d of r.devices) {
        // Devices beyond the rack are covered by the capacity alert, as in 2D
        if (d.uSlot < 1 || d.uSlot + d.uHeight - 1 > r.rackU) continue
        const depth = d.role === 'server' ? 0.78 : 0.5
        const h = d.uHeight * U
        const matrix = new THREE.Matrix4()
          .makeScale(FACE_W, h - 0.0022, depth)
          .setPosition(centers[i].x, PLINTH + (d.uSlot - 1) * U + h / 2, centers[i].z + FACE_Z - depth / 2)
        const group = groups.get(faceKey(d)) ?? { sample: d, items: [] }
        group.items.push({ matrix, rack: i, device: d })
        groups.set(faceKey(d), group)
      }
    })
    for (const { sample, items } of groups.values()) {
      const { panel, glow } = drawFace(sample, roleColor(sample.role))
      const front = own(new THREE.MeshStandardMaterial({
        map: texture(panel), emissiveMap: texture(glow), emissive: '#ffffff', emissiveIntensity: 1.1, metalness: 0.25, roughness: 0.5, clippingPlanes,
      }))
      instanced(box, [metal, metal, metal, metal, front, metal], items)
    }
  }

  function buildFloor(extent: number) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 256
    const g = tile.getContext('2d') as CanvasRenderingContext2D
    g.fillStyle = dark ? '#1a1f2e' : '#aab3c9'
    g.fillRect(0, 0, 256, 256)
    g.strokeStyle = dark ? '#2a3146' : '#8f9ab4'
    g.lineWidth = 4
    g.strokeRect(0, 0, 256, 256)
    const map = texture(tile)
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set((extent * 2) / 0.6, (extent * 2) / 0.6)
    // Fades out so the floor has no visible edge over the page background
    const fade = document.createElement('canvas')
    fade.width = fade.height = 256
    const f = fade.getContext('2d') as CanvasRenderingContext2D
    const radial = f.createRadialGradient(128, 128, 30, 128, 128, 128)
    radial.addColorStop(0, '#fff')
    radial.addColorStop(1, '#000')
    f.fillStyle = radial
    f.fillRect(0, 0, 256, 256)
    const floor = new THREE.Mesh(
      own(new THREE.PlaneGeometry(extent * 2, extent * 2)),
      own(new THREE.MeshStandardMaterial({ map, alphaMap: own(new THREE.CanvasTexture(fade)), transparent: true, roughness: 0.55, metalness: 0.1 })),
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.z = bounds.getCenter(new THREE.Vector3()).z
    floor.receiveShadow = true
    content.add(floor)
  }

  // ── Camera ───────────────────────────────────────────────────────────────
  const bounds = new THREE.Box3()
  const rackBox = (i: number) => new THREE.Box3(
    new THREE.Vector3(centers[i].x - RACK_W / 2, 0, centers[i].z - RACK_D / 2),
    new THREE.Vector3(centers[i].x + RACK_W / 2, rackHeight(racks[i]), centers[i].z + RACK_D / 2),
  )
  let focused: string | null = null
  let flight: { from: THREE.Vector3; to: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; start: number } | null = null

  /** Closest camera position along `direction` from which the whole box is in view, with a margin. */
  function frameBox(box: THREE.Box3, direction: THREE.Vector3): { position: THREE.Vector3; target: THREE.Vector3 } {
    const target = box.getCenter(new THREE.Vector3())
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(
      i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z,
    ))
    const probe = camera.clone()
    const dir = direction.clone().normalize()
    const fits = (distance: number) => {
      probe.position.copy(target).addScaledVector(dir, distance)
      probe.lookAt(target)
      probe.updateMatrixWorld()
      return corners.every((c) => {
        const p = c.clone().project(probe)
        return Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.92 && p.z < 1
      })
    }
    let near = box.getSize(new THREE.Vector3()).length() / 2
    let far = near * 12
    for (let i = 0; i < 24; i++) {
      const middle = (near + far) / 2
      if (fits(middle)) far = middle
      else near = middle
    }
    return { target, position: target.clone().addScaledVector(dir, far) }
  }

  function view(): { position: THREE.Vector3; target: THREE.Vector3 } | null {
    if (racks.length === 0) return null
    const index = racks.findIndex((r) => r.key === focused)
    if (index >= 0) return frameBox(rackBox(index), new THREE.Vector3(0.3, 0.07, 1))
    const rows = bounds.getSize(new THREE.Vector3()).z
    return frameBox(bounds, new THREE.Vector3(-0.5, 0.24 + Math.min(rows / 40, 0.4), 1))
  }

  function moveCamera(animate: boolean) {
    const index = racks.findIndex((r) => r.key === focused)
    inFront.constant = index >= 0 ? rowsInFrontLimit(centers[index].z) : Number.MAX_SAFE_INTEGER
    const next = view()
    if (!next) return
    if (animate && !reducedMotion) {
      flight = { from: camera.position.clone(), to: next.position, fromTarget: controls.target.clone(), toTarget: next.target, start: performance.now() }
    } else {
      flight = null
      camera.position.copy(next.position)
      controls.target.copy(next.target)
    }
    requestRender()
  }

  // ── Frames on demand ─────────────────────────────────────────────────────
  let frame = 0
  function render(now: number) {
    frame = 0
    if (flight) {
      const t = Math.min(1, (now - flight.start) / 850)
      const eased = 1 - (1 - t) ** 3
      camera.position.lerpVectors(flight.from, flight.to, eased)
      controls.target.lerpVectors(flight.fromTarget, flight.toTarget, eased)
      if (t === 1) flight = null
      requestRender()
    }
    controls.update()
    renderer.render(scene, camera)
  }
  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  controls.addEventListener('change', requestRender)
  controls.addEventListener('start', () => {
    flight = null
    options.onHover(null)
  })

  let sized = false
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (w === 0 || h === 0) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (!sized) {
      sized = true
      moveCamera(false)
    }
    requestRender()
  })
  resize.observe(host)

  // ── Pointer ──────────────────────────────────────────────────────────────
  const raycaster = new THREE.Raycaster()
  function hit(e: PointerEvent) {
    const r = renderer.domElement.getBoundingClientRect()
    raycaster.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const first = raycaster.intersectObjects([...lookup.keys()], false).find((h) => inFront.distanceToPoint(h.point) >= 0)
    return first?.instanceId === undefined ? undefined : lookup.get(first.object)?.[first.instanceId]
  }
  const showDevice = (e: PointerEvent, target: ReturnType<typeof hit>) => {
    const r = host.getBoundingClientRect()
    options.onHover(target?.device ? { x: e.clientX - r.left, y: e.clientY - r.top, device: target.device, rack: racks[target.rack] } : null)
  }
  let down: { x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => {
    down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null
  }
  const onUp = (e: PointerEvent) => {
    const click = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
    down = null
    const target = click ? hit(e) : undefined
    if (!target) return
    options.onPick(racks[target.rack].key)
    if (e.pointerType === 'touch') showDevice(e, target) // no hovering on a touch screen
  }
  const onMove = (e: PointerEvent) => {
    if (e.buttons !== 0) return
    const target = hit(e)
    renderer.domElement.style.cursor = target ? 'pointer' : 'grab'
    showDevice(e, target)
  }
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') options.onHover(null)
  }
  const onLost = (e: Event) => e.preventDefault() // allows the browser to restore it
  renderer.domElement.addEventListener('webglcontextlost', onLost)
  renderer.domElement.addEventListener('webglcontextrestored', options.onRestored)
  renderer.domElement.addEventListener('pointerdown', onDown)
  renderer.domElement.addEventListener('pointerup', onUp)
  renderer.domElement.addEventListener('pointermove', onMove)
  renderer.domElement.addEventListener('pointerleave', onLeave)

  return {
    setRacks(next) {
      clear()
      racks = next
      centers = floorPositions(next.length, PITCH).map((p) => new THREE.Vector3(p.x, 0, p.z))
      bounds.makeEmpty()
      racks.forEach((_, i) => {
        bounds.union(rackBox(i))
      })
      if (racks.length > 0) {
        const box = own(new THREE.BoxGeometry(1, 1, 1))
        buildCabinets(box)
        buildDevices(box)
        const sphere = bounds.getBoundingSphere(new THREE.Sphere())
        buildFloor(sphere.radius * 2.5 + 4)
        key.position.copy(sphere.center).add(new THREE.Vector3(-0.5, 1.1, 1).normalize().multiplyScalar(sphere.radius * 2.5 + 3))
        key.target.position.copy(sphere.center)
        Object.assign(key.shadow.camera, { left: -sphere.radius * 1.3, right: sphere.radius * 1.3, top: sphere.radius * 1.3, bottom: -sphere.radius * 1.3, near: 0.1, far: sphere.radius * 6 + 10 })
        key.shadow.camera.updateProjectionMatrix()
        controls.maxDistance = sphere.radius * 6 + 6
        renderer.shadowMap.needsUpdate = true
      }
      moveCamera(false)
    },
    focus(rackKey) {
      focused = rackKey
      moveCamera(sized)
    },
    dispose() {
      cancelAnimationFrame(frame)
      renderer.domElement.removeEventListener('webglcontextrestored', options.onRestored)
      resize.disconnect()
      controls.dispose()
      clear()
      environment.dispose()
      key.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
