import { type ReactNode, Suspense, lazy, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useRackViewStore } from '@/store/rackViewStore'
import type { Rack } from './three/rackRow'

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
  const [lastSelected, setLastSelected] = useState(selected)
  useEffect(() => {
    if (selected === lastSelected) return
    setLastSelected(selected)
    setOverview(false)
  }, [selected, lastSelected])

  return (
    <div className="h-[calc(100vh-136px)] min-h-[420px]">
      <Suspense fallback={<p className="p-8 text-center text-sm text-muted-foreground">{t('rack.view3dLoading')}</p>}>
        <Rack3DView
          racks={built.racks}
          focused={overview ? null : selected}
          onFocus={(key) => {
            if (key !== null) onSelect(key)
            setOverview(key === null)
          }}
        />
      </Suspense>
    </div>
  )
}
