import { useTranslation } from 'react-i18next'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { RoleDot } from '@/components/ui/kpi-tile'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Directive } from './directives'
import { FAMILIES, type FamilyEntry } from './families'

function EntryTable({ entries, withMore }: { entries: FamilyEntry[]; withMore: boolean }) {
  const { t } = useTranslation()
  const rows = entries.map((e) => ({ e, figs: withMore ? [...e.figures, ...(e.more ?? [])] : e.figures }))
  const cols = [...new Set(rows.flatMap((r) => r.figs.map((f) => f.labelKey)))]
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t(withMore ? 'reference.guide.model' : 'reference.guide.medium')}</TableHead>
          {cols.map((c) => (
            <TableHead key={c}>{t(c, { defaultValue: c })}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ e, figs }) => (
          <TableRow key={e.id}>
            <TableCell className="font-medium">
              <RoleDot tone={e.tone} />
              {e.id}
            </TableCell>
            {cols.map((c) => (
              <TableCell key={c}>{figs.find((f) => f.labelKey === c)?.value ?? ''}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function GuideBlock({ directive, when }: { directive: Directive; when: Record<string, string> }) {
  const { t } = useTranslation()
  const entries = FAMILIES[directive.family].entries()
  if (directive.kind === 'models') {
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3">
        {entries.map((e) => (
          <div key={e.id} data-testid="guide-card" className="rounded-[var(--radius)] border bg-card/70 p-3 dark:bg-card/5">
            <div className="font-semibold">
              <RoleDot tone={e.tone} />
              {e.id}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              {e.figures.map((f) => (
                <div key={f.labelKey}>
                  <dt className="text-xs text-muted-foreground">{t(f.labelKey)}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
            {when[e.id] && <p className="mt-2 text-sm">{when[e.id]}</p>}
          </div>
        ))}
      </div>
    )
  }
  if (directive.kind === 'specs') {
    return (
      <Accordion type="single" collapsible>
        <AccordionItem value="specs">
          <AccordionTrigger>{t('reference.guide.showAllModels')}</AccordionTrigger>
          <AccordionContent>
            <EntryTable entries={entries} withMore />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    )
  }
  return <EntryTable entries={entries} withMore={false} />
}
