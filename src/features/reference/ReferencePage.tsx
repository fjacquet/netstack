/**
 * In-app reference catalogs: renders the repo docs (docs/reference/*.md, the single source) as two tabs.
 * Both panels stay mounted so browser find-in-page can hit the inactive one (hidden="until-found"
 * plus a `beforematch` listener that switches the tab). Markdown is trusted build-time content;
 * raw HTML is not rendered. Chrome is i18n, content stays English.
 */
import { useEffect, useMemo, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AppMode } from '@/domain/schemas/mode'
import catalogMd from '../../../docs/reference/hpc-ai-hardware-catalog.md?raw'
import connectorsMd from '../../../docs/reference/connectors-optics-cables.md?raw'
import architecturesMd from '../../../docs/reference/rail-optimized-reference-architectures.md?raw'
import ethernetMd from '../../../docs/reference/ethernet-hardware-catalog.md?raw'
import fcMd from '../../../docs/reference/fc-hardware-catalog.md?raw'

const ETHERNET = { id: 'ethernet', labelKey: 'reference.ethernet', md: ethernetMd } as const
const FC = { id: 'fc', labelKey: 'reference.fc', md: fcMd } as const

const DOCS_BY_MODE: Record<AppMode, readonly { id: string; labelKey: string; md: string }[]> = {
  ethernet: [ETHERNET],
  fc: [FC],
  converged: [ETHERNET, FC],
  hpc: [
    { id: 'hardware', labelKey: 'reference.hardware', md: catalogMd },
    { id: 'connectors', labelKey: 'reference.connectors', md: connectorsMd },
    { id: 'architectures', labelKey: 'reference.architectures', md: architecturesMd },
  ],
}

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
  return <ModeDocs key={mode} docs={DOCS_BY_MODE[mode]} />
}

function ModeDocs({ docs: DOCS }: { docs: (typeof DOCS_BY_MODE)[AppMode] }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<DocId>(DOCS[0].id)
  const components = useMemo(
    () =>
      Object.fromEntries(
        DOCS.map((d) => [
          d.id,
          markdownComponents(regionNames(d.md, (n) => t('reference.tableName', { doc: t(d.labelKey), n }))),
        ]),
      ) as Record<DocId, Components>,
    [t, DOCS],
  )
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as DocId)} className="p-4">
      <TabsList aria-label={t('reference.tabs')} className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
        {DOCS.map((d) => (
          <TabsTrigger key={d.id} value={d.id} className={TAB_CLASS}>{t(d.labelKey)}</TabsTrigger>
        ))}
      </TabsList>
      {DOCS.map((d) => (
        <Panel key={d.id} id={d.id} active={tab === d.id} onFound={setTab}>
          <article className="ref-md">
            <Markdown remarkPlugins={[remarkGfm]} components={components[d.id]}>{d.md}</Markdown>
          </article>
        </Panel>
      ))}
    </Tabs>
  )
}
