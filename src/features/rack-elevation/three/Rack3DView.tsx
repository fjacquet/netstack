import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/components/theme-provider'
import type { Rack } from './rackRow'
import { type Hover, type RackScene, createRackScene } from './rackScene'

const TITLE_KEY = { server: 'rack.serverRack', network: 'rack.networkRack', fabric: 'hpc.fabricRack' } as const

interface Rack3DViewProps {
  racks: Rack[]
  /** Rack brought to the front, or null for the whole row */
  focused: string | null
  onFocus: (key: string | null) => void
}

/** Every rack of the design in 3D. View only: devices are moved in the 2D view. */
export default function Rack3DView({ racks, focused, onFocus }: Rack3DViewProps) {
  const { t, i18n } = useTranslation()
  const { theme } = useTheme()
  const dark = useMemo(
    () => theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches),
    [theme],
  )
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<RackScene | null>(null)
  const [hover, setHover] = useState<Hover | null>(null)
  const [failed, setFailed] = useState(false)

  // The scene outlives renders: it reads the latest callback through this ref
  const pick = useRef(onFocus)
  pick.current = onFocus

  // biome-ignore lint/correctness/useExhaustiveDependencies: name plates are drawn in the current language
  useEffect(() => {
    if (!host.current) return
    try {
      scene.current = createRackScene(host.current, {
        dark,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        plateText: (rack) => t(TITLE_KEY[rack.kind], { n: rack.number }),
        onPick: (key) => pick.current(key),
        onHover: setHover,
      })
    } catch {
      setFailed(true) // no WebGL
    }
    return () => {
      scene.current?.dispose()
      scene.current = null
      setHover(null)
    }
  }, [dark, i18n.language])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a rebuilt scene needs its racks again
  useEffect(() => scene.current?.setRacks(racks), [racks, dark, i18n.language])
  // biome-ignore lint/correctness/useExhaustiveDependencies: same, for the camera
  useEffect(() => scene.current?.focus(focused), [focused, dark, i18n.language])

  if (failed) {
    return <p role="alert" className="p-8 text-center text-sm text-muted-foreground">{t('rack.view3dUnavailable')}</p>
  }

  return (
    <div className="relative h-full min-h-[420px] w-full">
      <div ref={host} className="absolute inset-0 overflow-hidden" role="img" aria-label={t('rack.view3dLabel', { count: racks.length })} />
      <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-muted-foreground">{t('rack.view3dHint')}</p>
      {focused !== null && (
        <Button size="sm" variant="secondary" className="absolute right-4 top-3" onClick={() => onFocus(null)}>
          {t('rack.view3dAll')}
        </Button>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg"
          style={{ left: Math.min(hover.x + 14, (host.current?.clientWidth ?? 0) - 200), top: hover.y + 14 }}
        >
          <p className="font-semibold">{hover.device.label}</p>
          {hover.device.model && <p className="font-mono">{hover.device.model}</p>}
          <p className="text-muted-foreground">
            {t(TITLE_KEY[hover.rack.kind], { n: hover.rack.number })} · U{hover.device.uSlot}
            {hover.device.uHeight > 1 && `–U${hover.device.uSlot + hover.device.uHeight - 1}`}
          </p>
        </div>
      )}
    </div>
  )
}
