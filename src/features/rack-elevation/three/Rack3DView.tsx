import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { rackTitle } from '../rackTitle'
import { CABLE_COLORS, type CableKind } from './rackCables'
import type { Rack } from './rackRow'
import { type Hover, type RackScene, createRackScene } from './rackScene'

/** The theme really applied to the page, so a system theme change is followed too. */
const isDark = () => document.documentElement.classList.contains('dark')
function onThemeChange(notify: () => void) {
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributeFilter: ['class'] })
  return () => observer.disconnect()
}

interface Rack3DViewProps {
  racks: Rack[]
  /** Rack brought to the front, or null for the whole row */
  focused: string | null
  /** Seen from the back, where the cables are */
  rear: boolean
  /** FC directors have their ports in front instead of at the back */
  directorsFront: boolean
  /** A rack was clicked */
  onPick: (key: string) => void
}

/** Every rack of the design in 3D. View only: devices are moved in the 2D view. */
export default function Rack3DView({ racks, focused, rear, directorsFront, onPick }: Rack3DViewProps) {
  const { t, i18n } = useTranslation()
  const dark = useSyncExternalStore(onThemeChange, isDark)
  /** Goes up when the graphics context comes back after a GPU reset: the scene is rebuilt */
  const [restored, setRestored] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<RackScene | null>(null)
  const [hover, setHover] = useState<Hover | null>(null)
  const [failed, setFailed] = useState(false)

  // The scene outlives renders: it reads the latest callback through this ref
  const pick = useRef(onPick)
  pick.current = onPick
  const fromRear = useRef(rear)
  fromRear.current = rear

  // biome-ignore lint/correctness/useExhaustiveDependencies: name plates are drawn in the current language
  useEffect(() => {
    if (!host.current) return
    try {
      scene.current = createRackScene(host.current, {
        dark,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        plateText: (rack) => rackTitle(rack, t),
        onPick: (key) => {
          pick.current(key)
          scene.current?.focus(key, fromRear.current) // also when it was in front already and the view was turned
        },
        onRestored: () => setRestored((n) => n + 1),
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
  }, [dark, i18n.language, restored])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a rebuilt scene needs its racks again
  useEffect(() => scene.current?.setRacks(racks, directorsFront), [racks, directorsFront, dark, i18n.language, restored])
  // biome-ignore lint/correctness/useExhaustiveDependencies: same, for the camera
  useEffect(() => scene.current?.focus(focused, rear), [focused, rear, dark, i18n.language, restored])

  const kinds = useMemo(() => {
    const present = new Set(racks.flatMap((r) => r.cables.map((c) => c.kind)))
    return (Object.keys(CABLE_COLORS) as CableKind[]).filter((k) => present.has(k))
  }, [racks])

  if (failed) {
    return <p role="alert" className="p-8 text-center text-sm text-muted-foreground">{t('rack.view3dUnavailable')}</p>
  }

  return (
    <div className="relative h-full min-h-[420px] w-full">
      <div ref={host} className="absolute inset-0 overflow-hidden" role="img" aria-label={t('rack.view3dLabel', { count: racks.length })} />
      <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-muted-foreground">{t('rack.view3dHint')}</p>
      {rear && (
        <ul className="pointer-events-none absolute left-4 top-3 space-y-1 rounded-md border bg-popover/85 px-3 py-2 text-xs text-popover-foreground">
          {kinds.map((kind) => (
            <li key={kind} className="flex items-center gap-2">
              <span aria-hidden className="h-1 w-5 rounded-full" style={{ background: CABLE_COLORS[kind] }} />
              {t(`rack.cable.${kind}`)}
            </li>
          ))}
        </ul>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg"
          style={{ left: Math.min(hover.x + 14, (host.current?.clientWidth ?? 0) - 200), top: Math.min(hover.y + 14, (host.current?.clientHeight ?? 0) - 76) }}
        >
          <p className="font-semibold">{hover.device.label}</p>
          {hover.device.model && <p className="font-mono">{hover.device.model}</p>}
          <p className="text-muted-foreground">
            {rackTitle(hover.rack, t)} · U{hover.device.uSlot}
            {hover.device.uHeight > 1 && `–U${hover.device.uSlot + hover.device.uHeight - 1}`}
          </p>
        </div>
      )}
    </div>
  )
}
