import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { AppMode } from '@/domain/schemas/mode'

interface ModeSelectorProps {
  mode: AppMode
  onModeChange: (m: AppMode) => void
}

export function ModeSelector({ mode, onModeChange }: ModeSelectorProps) {
  const { t } = useTranslation()

  return (
    <div
      className="flex items-center gap-1 ml-4"
      aria-label={t('mode.selectLabel')}
    >
      <Button
        variant={mode === 'ethernet' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('ethernet')}
      >
        {t('mode.ethernet')}
      </Button>
      <Button
        variant={mode === 'fc' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('fc')}
      >
        {t('mode.fc')}
      </Button>
      <Button
        variant={mode === 'converged' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('converged')}
      >
        {t('mode.converged')}
      </Button>
      <Button
        variant={mode === 'hpc' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('hpc')}
      >
        {t('mode.hpc')}
      </Button>
    </div>
  )
}
