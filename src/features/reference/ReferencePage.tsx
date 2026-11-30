/**
 * In-app reference: presales guides per mode (src/features/reference/guides), one tab per page.
 * Each `##` section is a glass card; `netstack` fences render catalog blocks. All panels stay mounted
 * so browser find-in-page can hit the inactive one (hidden="until-found" plus a `beforematch`
 * listener that switches the tab). Markdown is trusted build-time content; raw HTML is not rendered.
 */
import { useEffect, useMemo, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AppMode } from '@/domain/schemas/mode'
import { GuideBlock } from './guides/blocks'
import { GUIDES_BY_MODE, guideMarkdown } from './guides'
import { parseGuide } from './guides/parse'

type DocId = string

const TAB_CLASS =
  'flex-none rounded-none bg-transparent relative data-[state=active]:bg-transparent data-[state=active]:shadow-none ' +
  'after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-transparent data-[state=active]:after:border-primary'

/** Region name per table, keyed by the table's start line: nearest preceding heading, else (or when repeated) a numbered fallback. */
export function regionNames(md: string, fallback: (n: number) => string): Map<number, string> {
  const names = new Map<number, string>()
  const used = new Set<string>()
  let heading = ''
  let prevTable = false
  md.split('\n').forEach((line, i) => {
    const h = /^#{1,6}\s+(.*)$/.exec(line)
    if (h) heading = h[1].replace(/[*_`]/g, '').trim()
    const isTable = line.trimStart().startsWith('|')
    if (isTable && !prevTable) {
      const n = names.size + 1
      const name = heading && !used.has(heading) ? heading : fallback(n)
      used.add(name)
      names.set(i + 1, name)
    }
    prevTable = isTable
  })
  return names
}

function markdownComponents(names: Map<number, string>): Components {
  return {
    // Keyboard-scrollable labelled region; sticky opaque header via the .ref-table rules in index.css
    table: ({ node, ...props }: ComponentProps<'table'> & { node?: { position?: { start: { line: number } } } }) => (
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable table region must be keyboard-focusable (WCAG 2.1.1)
      <div role="region" tabIndex={0} aria-label={names.get(node?.position?.start.line ?? 0)} className="ref-region rounded-[var(--radius)] border bg-card/70 dark:bg-card/5 backdrop-blur-md">
        <table {...props} className="ref-table" />
      </div>
    ),
    a: ({ node: _node, ...props }: ComponentProps<'a'> & { node?: unknown }) => (
      <a {...props} target="_blank" rel="noopener noreferrer" className="text-primary underline" />
    ),
  }
}

function Panel({ id, active, onFound, children }: { id: DocId; active: boolean; onFound: (id: DocId) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  // Set imperatively: React 19.3 would turn hidden="until-found" into a plain boolean `hidden`
  useLayoutEffect(() => {
    if (active) ref.current?.removeAttribute('hidden')
    else ref.current?.setAttribute('hidden', 'until-found')
  }, [active])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const found = () => onFound(id)
    el.addEventListener('beforematch', found)
    return () => el.removeEventListener('beforematch', found)
  }, [id, onFound])
  // Padding lives on the inner wrapper: a padded panel would leave a visible gap while until-found-hidden
  return (
    <TabsContent ref={ref} value={id} forceMount>
      <div className="p-4 max-w-none">{children}</div>
    </TabsContent>
  )
}

export default function ReferencePage({ mode }: { mode: AppMode }) {
  // Keyed on mode: the tab state restarts on the first document, no stale tab id
  return <ModeDocs key={mode} docs={GUIDES_BY_MODE[mode]} />
}

function GuideArticle({ id, label }: { id: string; label: string }) {
  const { t, i18n } = useTranslation()
  const sections = useMemo(() => parseGuide(guideMarkdown(i18n.resolvedLanguage ?? i18n.language, id)), [i18n.resolvedLanguage, i18n.language, id])
  let tables = 0 // keeps table region names unique across the page
  const md = (text: string, key: number) => {
    const offset = tables
    const names = regionNames(text, (n) => t('reference.tableName', { doc: label, n: n + offset }))
    tables += names.size
    return (
      <Markdown key={key} remarkPlugins={[remarkGfm]} components={markdownComponents(names)}>
        {text}
      </Markdown>
    )
  }
  return (
    <article className="ref-md space-y-4">
      {sections.map((s, i) => {
        const body = s.parts.map((p, j) => (p.type === 'md' ? md(p.text, j) : <GuideBlock key={j} directive={p.directive} when={p.when} />))
        return s.title ? (
          <Card key={i} className="p-4">
            <h2>{s.title}</h2>
            {body}
          </Card>
        ) : (
          <div key={i}>{body}</div>
        )
      })}
    </article>
  )
}

function ModeDocs({ docs: DOCS }: { docs: (typeof GUIDES_BY_MODE)[AppMode] }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<DocId>(DOCS[0].id)
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as DocId)} className="p-4">
      <TabsList aria-label={t('reference.tabs')} className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
        {DOCS.map((d) => (
          <TabsTrigger key={d.id} value={d.id} className={TAB_CLASS}>{t(d.labelKey)}</TabsTrigger>
        ))}
      </TabsList>
      {DOCS.map((d) => (
        <Panel key={d.id} id={d.id} active={tab === d.id} onFound={setTab}>
          <GuideArticle id={d.id} label={t(d.labelKey)} />
        </Panel>
      ))}
    </Tabs>
  )
}
