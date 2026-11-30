import type { AppMode } from '@/domain/schemas/mode'

const FILES = import.meta.glob('./*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

type Guide = { id: string; labelKey: string }
const g = (id: string): Guide => ({ id, labelKey: `reference.pages.${id}` })

export const GUIDES_BY_MODE: Record<AppMode, readonly Guide[]> = {
  ethernet: [g('ethernet-guide'), g('ethernet-cables')],
  fc: [g('fc-guide'), g('fc-optics')],
  converged: [g('ethernet-guide'), g('fc-guide'), g('ethernet-cables'), g('fc-optics')],
  hpc: [g('hpc-hardware'), g('hpc-cables'), g('hpc-architectures')],
}

/** Page content in `locale` (a code such as `fr` or `fr-CH`), falling back to English; '' when the page does not exist yet. */
export function guideMarkdown(locale: string, id: string): string {
  const lang = locale.split('-')[0]
  return FILES[`./${lang}/${id}.md`] ?? FILES[`./en/${id}.md`] ?? ''
}
