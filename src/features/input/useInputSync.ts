import { type FocusEvent, useEffect, useRef } from 'react'
import type { FieldValues, Path, PathValue, UseFormReturn } from 'react-hook-form'

interface SyncedInput {
  racks: { serverCount: number }[]
}
type RackFields = FieldValues & { rackCount: number; rackServers: number[] }

const DEBOUNCE_MS = 150
const DEFAULT_SERVERS = 16
/** An emptied or unfinished number field keeps the stored value */
const typed = (value: unknown): number | null =>
  value === '' || value === null || value === undefined || Number.isNaN(Number(value)) ? null : Number(value)

/**
 * Sends form edits to an input store: numbers and racks after a short pause, all pending ones
 * together, and selects at once. The store keeps numbers in range; when a field is left, the
 * returned `onBlur` shows the value really used.
 */
export function useInputSync<F extends RackFields, I extends SyncedInput>(
  form: UseFormReturn<F>,
  getInput: () => I,
  setInput: (partial: Partial<I>) => void,
  numberFields: readonly string[],
): { onBlur: (e: FocusEvent) => void } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flush = useRef(() => {})

  // biome-ignore lint/correctness/useExhaustiveDependencies: getInput and numberFields are constants of each form
  useEffect(() => {
    const set = (name: string, value: unknown) => form.setValue(name as Path<F>, value as PathValue<F, Path<F>>)

    const commit = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      const values = form.getValues() as RackFields
      const stored = getInput().racks
      const count = Math.max(1, Math.min(200, Math.round(typed(values.rackCount) ?? stored.length)))
      const servers = Array.from({ length: count }, (_, i) =>
        typed(values.rackServers?.[i]) ?? stored[i]?.serverCount ?? DEFAULT_SERVERS)
      if (count !== values.rackServers?.length) set('rackServers', servers)
      const numbers = numberFields.flatMap((name) => {
        const value = typed(values[name])
        return value === null ? [] : [[name, value]]
      })
      setInput({ racks: servers.map((serverCount) => ({ serverCount })), ...Object.fromEntries(numbers) } as Partial<I>)
    }

    flush.current = () => {
      if (timer.current) commit()
    }

    const subscription = form.watch((values, { name }) => {
      if (name === 'rackServers') return // resized by commit
      if (name === 'rackCount' || name?.startsWith('rackServers.') || (name && numberFields.includes(name))) {
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(commit, DEBOUNCE_MS)
        return
      }
      const selects = Object.entries(values).filter(([key, value]) =>
        key !== 'rackCount' && key !== 'rackServers' && !numberFields.includes(key) &&
        value !== undefined && value !== null && String(value) !== '')
      if (selects.length > 0) setInput(Object.fromEntries(selects) as Partial<I>)
    })

    return () => {
      subscription.unsubscribe()
      flush.current() // leaving the page must not lose the last edit
    }
  }, [form, setInput])

  return {
    onBlur: (e) => {
      const name = (e.target as HTMLInputElement).name
      if (!name) return
      // Save what was typed first: only then is the stored value the one to show
      flush.current()
      const input = getInput() as SyncedInput & Record<string, unknown>
      const rack = /^rackServers\.(\d+)$/.exec(name)
      const used = rack ? input.racks[Number(rack[1])]?.serverCount
        : name === 'rackCount' ? input.racks.length
        : numberFields.includes(name) ? input[name] : undefined
      if (used !== undefined && form.getValues(name as Path<F>) !== used) {
        form.setValue(name as Path<F>, used as PathValue<F, Path<F>>)
      }
    },
  }
}
