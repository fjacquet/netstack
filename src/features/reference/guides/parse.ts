import { type Directive, parseDirective, substituteTokens, whenLines } from './directives'

export type Part = { type: 'md'; text: string } | { type: 'block'; directive: Directive; when: Record<string, string> }
/** `title` is '' for the preamble before the first `##`. */
export type Section = { title: string; parts: Part[] }

const FENCE = /```netstack\n([\s\S]*?)\n```[ \t]*\n?/g
const WHEN_LIST = /^\s*(?:- \*\*.+?\*\*:.*(?:\n|$))*/

function parts(text: string): Part[] {
  const out: Part[] = []
  let last = 0
  for (const m of text.matchAll(FENCE)) {
    const end = m.index + m[0].length
    out.push({ type: 'md', text: text.slice(last, m.index) })
    const directive = parseDirective(m[1])
    const models = directive.kind === 'models' // a list after a specs or reach block is ordinary prose
    out.push({ type: 'block', directive, when: models ? whenLines(text, end) : {} })
    last = end + (models ? (WHEN_LIST.exec(text.slice(end))?.[0].length ?? 0) : 0)
  }
  out.push({ type: 'md', text: text.slice(last) })
  return out.filter((p) => p.type === 'block' || p.text.trim())
}

/** Substitutes tokens, splits at `##` and turns `netstack` fences into blocks. Throws on a bad token or directive. */
export function parseGuide(raw: string): Section[] {
  const sections: { title: string; lines: string[] }[] = [{ title: '', lines: [] }]
  let fence = false
  for (const line of substituteTokens(raw).split('\n')) {
    if (line.startsWith('```')) fence = !fence
    const h = !fence && /^## (.+)$/.exec(line)
    if (h) sections.push({ title: h[1].trim(), lines: [] })
    else sections[sections.length - 1].lines.push(line)
  }
  return sections.map((s) => ({ title: s.title, parts: parts(s.lines.join('\n')) })).filter((s) => s.title || s.parts.length)
}
