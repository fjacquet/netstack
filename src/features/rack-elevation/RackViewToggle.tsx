import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { Button } from '@/components/ui/button'
import { useRackViewStore } from '@/store/rackViewStore'

/** 2D / 3D switch of the rack page; the choice is kept in this browser. */
export function RackViewToggle() {
  const { t } = useTranslation()
  const { is3D, setIs3D } = useRackViewStore(useShallow((s) => s))
  return (
    <fieldset className="ml-auto flex items-center gap-1 rounded-full border bg-muted/50 p-0.5">
      <legend className="sr-only">{t('rack.viewLabel')}</legend>
      {([false, true] as const).map((value) => (
        <Button
          key={String(value)}
          type="button"
          size="sm"
          variant={is3D === value ? 'default' : 'ghost'}
          aria-pressed={is3D === value}
          className="h-7 rounded-full px-3 text-xs"
          onClick={() => setIs3D(value)}
        >
          {value ? '3D' : '2D'}
        </Button>
      ))}
    </fieldset>
  )
}
