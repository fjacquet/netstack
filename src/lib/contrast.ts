/** WCAG contrast ratio. Inputs: `#rrggbb` or an HSL triplet "H S% L%". */
function toRgb(c: string): [number, number, number] {
  if (c.startsWith('#')) {
    const n = Number.parseInt(c.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const [h, s, l] = c.split(/\s+/).map((v) => Number.parseFloat(v))
  const sat = s / 100
  const lig = l / 100
  const a = sat * Math.min(lig, 1 - lig)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

function luminance(c: string): number {
  const [r, g, b] = toRgb(c).map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
