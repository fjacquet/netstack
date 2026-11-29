/**
 * In-app reference catalogs: renders the repo docs (docs/reference/*.md, the single source) as two tabs.
 * Both panels stay mounted so browser find-in-page can hit the inactive one (hidden="until-found"
 * plus a `beforematch` listener that switches the tab). Markdown is trusted build-time content;
 * raw HTML is not rendered. Chrome is i18n, content stays English.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import catalogMd from '../../../docs/reference/hpc-ai-hardware-catalog.md?raw'
import connectorsMd from '../../../docs/reference/connectors-optics-cables.md?raw'

const DOCS = [
  { id: 'hardware', labelKey: 'reference.hardware', md: catalogMd },
  { id: 'connectors', labelKey: 'reference.connectors', md: connectorsMd },
] as const

type DocId = (typeof DOCS)[number]['id']

const TAB_CLASS =
  'flex-none rounded-none bg-transparent relative data-[state=active]:bg-transparent data-[state=active]:shadow-none ' +
  'after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-transparent data-[state=active]:after:border-primary'

function MarkdownComponents(regionLabel: string): Components {
  return {
    // Keyboard-scrollable labelled region; sticky opaque header via the .ref-table rules in index.css
    table: ({ node: _node, ...props }: ComponentProps<'table'> & { node?: unknown }) => (
      <div role="region" tabIndex={0} aria-label={regionLabel} className="ref-region">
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

export default function ReferencePage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<DocId>('hardware')
  const components = MarkdownComponents(t('reference.region'))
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
            <Markdown remarkPlugins={[remarkGfm]} components={components}>{d.md}</Markdown>
          </article>
        </Panel>
      ))}
    </Tabs>
  )
}
