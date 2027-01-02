import { type ReactNode, Suspense, lazy, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useRackViewStore } from '@/store/rackViewStore'
import { ViewErrorBoundary } from './ViewErrorBoundary'
import { rackTitle } from './rackTitle'
import { type Rack, isDirector } from './three/rackRow'

// Three.js is only downloaded once 3D is turned on
const Rack3DView = lazy(() => import('./three/Rack3DView'))

interface RackStageProps {
  /** Racks of the whole design for the 3D view */
  racks: () => Rack[]
  /** Identity of the design: racks are rebuilt when it changes */
  design: object
  selected: string
  onSelect: (key: string) => void
  /** The 2D drawing of the selected rack */
  children: ReactNode
}

/** Body of the rack page: the selected rack in 2D, or the whole row in 3D. */
export function RackStage({ design, children, ...rest }: RackStageProps) {
  const is3D = useRackViewStore(useShallow((s) => s.is3D))
  return is3D ? <Stage3D design={design} {...rest} /> : (
    <ScrollArea className="flex-1">
      <div className="py-6">{children}</div>
    </ScrollArea>
  )
}

function Stage3D({ racks, design, selected, onSelect }: Omit<RackStageProps, 'children'>) {
  const { t } = useTranslation()
  const [built, setBuilt] = useState(() => ({ design, racks: racks() }))
  if (built.design !== design) setBuilt({ design, racks: racks() })

  // Opens on the whole row; choosing a rack in the list, or clicking one, brings it to the front
  const [overview, setOverview] = useState(true)
  const [rear, setRear] = useState(false)
  const { directorsFront, setDirectorsFront } = useRackViewStore(useShallow((s) => s))
  const hasDirectors = built.racks.some((r) => r.devices.some(isDirector))
  const [lastSelected, setLastSelected] = useState(selected)
  if (selected !== lastSelected) {
    setLastSelected(selected)
    setOverview(false)
  }
  // A smaller design may no longer have the selected rack
  const rack = built.racks.find((r) => r.key === selected)
  const focused = overview || !rack ? null : selected
  const message = (key: string, role?: 'alert') => (
    <p role={role} className="p-8 text-center text-sm text-muted-foreground">{t(key)}</p>
  )

  return (
    <div className="relative h-[calc(100vh-136px)] min-h-[420px]">
      <ViewErrorBoundary fallback={message('rack.view3dFailed', 'alert')}>
        <Suspense fallback={message('rack.view3dLoading')}>
          <Rack3DView
            racks={built.racks}
            focused={focused}
            rear={rear}
            directorsFront={directorsFront}
            onPick={(key) => {
              onSelect(key)
              setLastSelected(key)
              setOverview(false)
            }}
          />
          <div className="absolute right-4 top-3 flex flex-wrap justify-end gap-2">
            {hasDirectors && (
              <Button size="sm" variant="secondary" onClick={() => setDirectorsFront(!directorsFront)}>
                {directorsFront ? t('rack.view3dDirectorsRear') : t('rack.view3dDirectorsFront')}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => setRear(!rear)}>
              {rear ? t('rack.view3dFront') : t('rack.view3dRear')}
            </Button>
            {rack && (
              <Button size="sm" variant="secondary" onClick={() => setOverview(focused !== null)}>
                {focused !== null ? t('rack.view3dAll') : t('rack.view3dFocus', { rack: rackTitle(rack, t) })}
              </Button>
            )}
          </div>
        </Suspense>
      </ViewErrorBoundary>
    </div>
  )
}
