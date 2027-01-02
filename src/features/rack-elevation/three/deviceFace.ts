/**
 * Both sides of the equipment drawn on a canvas, generic on purpose: port grids for switches, drive
 * bays for servers, no vendor look. Returns the panel and its lights (drawn on black, used as glow).
 */
import type { RackDevice } from '../types'

const W = 1536
const H_PER_U = 141 // keeps the 482.6 x 44.45 mm proportion of a rack unit

type Ctx = CanvasRenderingContext2D
type Box = { x: number; y: number; w: number; h: number }

const canvas = (h: number): [HTMLCanvasElement, Ctx] => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = h
  return [c, c.getContext('2d') as Ctx]
}

const fillBox = (g: Ctx, b: Box, color: string, r = 6) => {
  g.fillStyle = color
  g.beginPath()
  g.roundRect(b.x, b.y, b.w, b.h, r)
  g.fill()
}

/** Ports drawn on a switch: two rows per unit; large chassis show four cards instead of thousands of ports. */
export function portGrid(d: RackDevice): { area: Box; count: number; rows: number; cw: number; ch: number } {
  const h = H_PER_U * d.uHeight
  const cards = Math.min(Math.max(1, d.uHeight), 4)
  const area = { x: 380, y: h * 0.08, w: W - 420, h: h * 0.84 }
  const count = Math.min(d.totalPorts > 0 ? d.totalPorts : 64, 64 * cards)
  const rows = 2 * cards
  return { area, count, rows, cw: Math.min(area.w / Math.ceil(count / rows), 64), ch: area.h / rows }
}

/** Centre of port `n` as fractions of the panel, from its top left corner. */
export function portCenter(d: RackDevice, n: number): { u: number; v: number } {
  const { area, rows, cw, ch } = portGrid(d)
  return { u: (area.x + (Math.floor(n / rows) + 0.5) * cw) / W, v: (area.y + ((n % rows) + 0.56) * ch) / (H_PER_U * d.uHeight) }
}

/** Connectors at the back of a server: first one's left edge, and their spacing */
const REAR_X = 270
const REAR_STEP = 40
export const SERVER_REAR_PORTS = 24

/** Centre of connector `n` at the back of a server, from the middle outwards to the right. */
export const serverPortCenter = (d: RackDevice, n: number): { u: number; v: number } => ({
  u: (REAR_X + 15 + ((8 + n) % SERVER_REAR_PORTS) * REAR_STEP) / W,
  v: ((n % d.uHeight) + 0.5) / d.uHeight,
})

/** Port grid with a link light above each port. */
function ports(g: Ctx, glow: Ctx, d: RackDevice) {
  const { area, count, rows, cw, ch } = portGrid(d)
  for (let i = 0; i < count; i++) {
    const x = area.x + Math.floor(i / rows) * cw
    const y = area.y + (i % rows) * ch
    fillBox(g, { x: x + 3, y: y + ch * 0.24, w: cw - 6, h: ch * 0.64 }, '#05070b', 4)
    g.strokeStyle = '#59616f'
    g.lineWidth = 2
    g.stroke()
    fillBox(glow, { x: x + cw / 2 - 5, y: y + ch * 0.07, w: 10, h: 7 }, i % 7 === 3 ? '#f5a524' : '#37e08a', 2)
  }
}

/** Port side of a switch. */
function switchFace(g: Ctx, glow: Ctx, h: number, d: RackDevice, accent: string) {
  const body = g.createLinearGradient(0, 0, 0, h)
  body.addColorStop(0, '#343b49')
  body.addColorStop(0.5, '#232936')
  body.addColorStop(1, '#171b24')
  g.fillStyle = body
  g.fillRect(0, 0, W, h)
  fillBox(g, { x: 0, y: 0, w: 26, h }, accent, 0)
  fillBox(glow, { x: 0, y: 0, w: 26, h }, accent, 0)

  g.fillStyle = '#f4f6fb'
  g.font = '600 44px ui-monospace, Menlo, monospace'
  g.textBaseline = 'middle'
  g.fillText(d.model, 52, h / 2 - 16, 300)
  g.fillStyle = accent
  g.fillRect(52, h / 2 + 18, 90, 8)
  ports(g, glow, d)
}

function serverFace(g: Ctx, glow: Ctx, h: number, units: number) {
  const body = g.createLinearGradient(0, 0, 0, h)
  body.addColorStop(0, '#7d8798')
  body.addColorStop(1, '#565f70')
  g.fillStyle = body
  g.fillRect(0, 0, W, h)
  fillBox(g, { x: 0, y: 0, w: 58, h }, '#20252f', 0)
  fillBox(g, { x: W - 58, y: 0, w: 58, h }, '#20252f', 0)
  fillBox(glow, { x: 20, y: h / 2 - 24, w: 18, h: 18 }, '#4aa8ff', 9)
  fillBox(glow, { x: 20, y: h / 2 + 6, w: 18, h: 18 }, '#37e08a', 9)

  const bayRow = units <= 2 ? h * 0.8 : H_PER_U * 1.6
  const top = units <= 2 ? h * 0.1 : H_PER_U * 0.2
  const cols = units === 1 ? 10 : 24
  const cw = (W - 156) / cols
  for (let i = 0; i < cols; i++) {
    const x = 78 + i * cw
    fillBox(g, { x: x + 3, y: top, w: cw - 6, h: bayRow }, '#161a22', 5)
    fillBox(g, { x: x + 8, y: top + 8, w: cw - 16, h: units === 1 ? 20 : 30 }, '#4b5464', 4)
    fillBox(glow, { x: x + cw / 2 - 5, y: top + bayRow - 18, w: 10, h: 8 }, '#37e08a', 2)
  }
  if (units > 2) {
    // Tall (GPU) servers: a mesh grille under the drive bays
    const gy = top + bayRow + 26
    fillBox(g, { x: 78, y: gy, w: W - 156, h: h - gy - 26 }, '#10141b', 10)
    g.fillStyle = '#39414f'
    for (let y = gy + 16; y < h - 42; y += 20) {
      for (let x = 92 + ((y - gy) % 40 < 20 ? 0 : 10); x < W - 94; x += 20) {
        g.beginPath()
        g.arc(x, y, 5, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
}

/** Devices with the same key share their drawings. */
export const faceKey = (d: RackDevice): string => `${d.role}|${d.model}|${d.uHeight}|${d.totalPorts}`

/** Main side of a device: drive bays of a server, ports of a switch. */
export function drawFace(d: RackDevice, accent: string): { panel: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const h = H_PER_U * d.uHeight
  const [panel, g] = canvas(h)
  const [glow, l] = canvas(h)
  l.fillStyle = '#000'
  l.fillRect(0, 0, W, h)
  if (d.role === 'server') serverFace(g, l, h, d.uHeight)
  else switchFace(g, l, h, d, accent)
  g.strokeStyle = 'rgba(0,0,0,.55)'
  g.lineWidth = 6
  g.strokeRect(0, 0, W, h)
  return { panel, glow }
}

/**
 * Other side of a device: power supplies and fans, with the network connectors of a server, or the
 * model and role colour of a switch, as this is the side seen from the front of the rack.
 */
export function drawRear(d: RackDevice, accent: string): HTMLCanvasElement {
  const h = H_PER_U * d.uHeight
  const [c, g] = canvas(h)
  g.fillStyle = d.role === 'server' ? '#4a5261' : '#2a303d'
  g.fillRect(0, 0, W, h)
  for (let u = 0; u < d.uHeight; u++) {
    const y = u * H_PER_U
    for (const x of [26, W - 236]) {
      fillBox(g, { x, y: y + 14, w: 210, h: H_PER_U - 28 }, '#20252f', 8) // power supply
      fillBox(g, { x: x + 16, y: y + 34, w: 66, h: H_PER_U - 68 }, '#07090d', 6)
      g.strokeStyle = '#69748a'
      g.lineWidth = 5
      g.beginPath()
      g.arc(x + 146, y + H_PER_U / 2, 40, 0, Math.PI * 2)
      g.stroke()
    }
    for (let n = 0; n < SERVER_REAR_PORTS; n++) fillBox(g, { x: REAR_X + n * REAR_STEP, y: y + 38, w: 30, h: H_PER_U - 76 }, '#0c0f15', 4)
  }
  if (d.role !== 'server') {
    fillBox(g, { x: 0, y: 0, w: 18, h }, accent, 0)
    fillBox(g, { x: W / 2 - 190, y: h / 2 - 34, w: 380, h: 68 }, '#171b24', 8)
    g.fillStyle = '#f4f6fb'
    g.font = '600 42px ui-monospace, Menlo, monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(d.model, W / 2, h / 2 + 2, 360)
  }
  g.strokeStyle = 'rgba(0,0,0,.55)'
  g.lineWidth = 6
  g.strokeRect(0, 0, W, h)
  return c
}

/** Name plate above a rack; `width` in pixels, smaller when there are many racks. */
export function drawPlate(text: string, width: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = width
  c.height = width / 6
  const g = c.getContext('2d') as Ctx
  g.fillStyle = '#eef1ff'
  g.font = `600 ${width * 0.081}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, width / 2, c.height * 0.52, width * 0.96)
  return c
}
