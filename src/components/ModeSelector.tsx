import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { AppModeSchema, type AppMode } from '@/domain/schemas/mode'

interface ModeSelectorProps {
  mode: AppMode
  onModeChange: (m: AppMode) => void
}

export function ModeSelector({ mode, onModeChange }: ModeSelectorProps) {
  const { t } = useTranslation()

  return (
    <div
      className="flex items-center gap-1 ml-4 rounded-full border bg-muted/50 p-1"
      aria-label={t('mode.selectLabel')}
    >
      {AppModeSchema.options.map((m) => (
        <Button
          key={m}
          variant={mode === m ? 'default' : 'ghost'}
          size="sm"
          className="rounded-full"
          onClick={() => onModeChange(m)}
        >
          {t(`mode.${m}`)}
        </Button>
      ))}
    </div>
  )
}
