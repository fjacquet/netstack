import css from './index.css?raw'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '@/lib/contrast'

const block = (sel: string) => {
  const start = css.indexOf(`${sel} {`)
  return css.slice(start, css.indexOf('\n  }', start))
}
const root = block(':root')
const dark = block('.dark')
const val = (b: string, name: string) => b.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim()
const ROLES = ['leaf', 'spine', 'oob', 'fc', 'fcb', 'server', 'cable', 'power']

describe('theme tokens', () => {
  for (const [label, b] of [[':root', root], ['.dark', dark]] as const) {
    it(`${label} defines role stops and app gradient`, () => {
      for (const r of ROLES) {
        expect(val(b, `--role-${r}`), r).toBeTruthy()
        expect(val(b, `--role-${r}-to`), r).toBeTruthy()
      }
      expect(val(b, '--app-gradient')).toContain('radial-gradient')
    })
  }
  it('white on every role stop is AA in :root and .dark (except power)', () => {
    for (const b of [root, dark])
      for (const r of ROLES.filter((x) => x !== 'power'))
        for (const s of [`--role-${r}`, `--role-${r}-to`])
          expect(contrastRatio('#ffffff', val(b, s) as string), s).toBeGreaterThanOrEqual(4.5)
  })
  it('muted-foreground is AA on the page background', () => {
    expect(contrastRatio(val(root, '--muted-foreground') as string, '#f8fafc')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(val(dark, '--muted-foreground') as string, '#0f172a')).toBeGreaterThanOrEqual(4.5)
  })
  it('has the role-gradient-leaf utility', () => {
    expect(css).toContain('@utility role-gradient-leaf')
  })
  it('popover stays opaque in @theme', () => {
    expect(css).toMatch(/--color-popover:\s*hsl\(var\(--popover\)\);/)
  })
})
