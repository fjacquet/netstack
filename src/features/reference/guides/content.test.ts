import { describe, expect, it } from 'vitest'
import { parseGuide } from './parse'
import { FAMILIES } from './families'
import { substituteTokens } from './directives'

const PAGES = import.meta.glob('./*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const EN = Object.entries(PAGES).filter(([p]) => p.startsWith('./en/'))
const NOISE = /✅|⚠️|❌|src\/|https?:|ADR/
// A number glued to a unit is a catalog figure: it must come from a token or a block.
const FIGURE = /\d+\s?(?:[kn]?m|W|G|U)\b/
const GUIDE_HEADINGS = ['In brief', 'Which model to choose?', 'Cables and optics: what, when', 'Full specifications']

const inProse = (md: string) => {
  let fence = false
  return md
    .split('\n')
    .filter((l) => {
      if (l.startsWith('```')) fence = !fence
      return !fence && !l.startsWith('```')
    })
    .map((l) => l.replace(/\{\{[^}]+\}\}/g, ''))
}

describe('English guide pages', () => {
  it('exist for ethernet, fc and hpc', () => {
    expect(EN.map(([p]) => p.slice(5, -3)).sort()).toEqual(expect.arrayContaining(['ethernet-cables', 'ethernet-guide', 'fc-guide', 'fc-optics', 'hpc-architectures', 'hpc-cables', 'hpc-hardware']))
  })
  describe.each(EN)('%s', (path, md) => {
    it('has valid directives, resolvable tokens and one "when" line per model', () => {
      const sections = parseGuide(md) // throws on a bad fence or token
      for (const part of sections.flatMap((s) => s.parts)) {
        if (part.type !== 'block' || part.directive.kind !== 'models') continue
        const ids = FAMILIES[part.directive.family].entries().map((e) => e.id)
        expect(Object.keys(part.when).sort()).toEqual([...ids].sort())
      }
      expect(() => substituteTokens(md)).not.toThrow()
    })
    it('has no noise marks, paths or links', () => {
      expect(inProse(md).filter((l) => NOISE.test(l))).toEqual([])
    })
    it('types no catalog figure in prose', () => {
      expect(inProse(md).filter((l) => FIGURE.test(l))).toEqual([])
    })
    if (path.endsWith('-guide.md')) {
      it('has the four headings in order', () => {
        expect(parseGuide(md).map((s) => s.title).filter(Boolean)).toEqual(GUIDE_HEADINGS)
      })
    }
  })
})
