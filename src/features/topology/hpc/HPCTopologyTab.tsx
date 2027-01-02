import type { FabricRole } from '@/domain/schemas/hpc-input'
import { useMemo, useState } from 'react'
import { ReactFlow, ReactFlowProvider, Background, Controls } from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { useTheme } from '@/components/theme-provider'
import { SwitchNode } from '../nodes/SwitchNode'
import { buildHPCTopologyGraph } from './buildHPCTopologyGraph'

// Module level: see ThreeTierTopologyTab (avoids React Flow re-registering node types).
const nodeTypes = { switchNode: SwitchNode }

/**
 * HPC fabric topology: one row per tier, compute/storage toggle when a storage fabric exists.
 * Shows an empty state when there is no BOM or the selected fabric could not be sized.
 */
export function HPCTopologyTab() {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const bom = useHPCResultStore(useShallow((s) => s.bom))
  const [fabric, setFabric] = useState<FabricRole>('compute')
  const selected = bom && bom[fabric] ? fabric : bom?.compute ? 'compute' : 'storage'
  const graph = useMemo(() => (bom ? buildHPCTopologyGraph(bom, selected) : null), [bom, selected])
  const colorMode =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      : theme

  if (!bom || !graph || graph.nodes.length === 0) {
    return (
      <div className="flex h-[calc(100vh-120px)] flex-col items-center justify-center gap-2 p-8 text-center">
        <h2 className="text-xl font-semibold">{t('topology.emptyHeading')}</h2>
        <p className="text-sm text-muted-foreground max-w-sm">{t('topology.emptyBody')}</p>
      </div>
    )
  }

  return (
    <div className="flex h-[calc(100vh-120px)] flex-col">
      {bom.storage && (
        <div className="h-12 flex items-center gap-2 px-4 border-b bg-secondary/30 shrink-0">
          {(['compute', 'storage'] as const).map((f) => (
            <button
              key={f}
              aria-pressed={selected === f}
              className={`px-3 py-1.5 text-sm rounded border border-border ${selected === f ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent'}`}
              onClick={() => setFabric(f)}
            >
              {t(`hpc.topology.${f}`)}
            </button>
          ))}
        </div>
      )}
      {(bom[selected]?.planes ?? 1) > 1 && (
        <p className="px-4 py-2 text-sm text-muted-foreground border-b shrink-0">
          {t('hpc.topology.planeLabel', { planes: bom[selected]?.planes })}
        </p>
      )}
      <div className="flex-1 min-h-0" aria-label={t('topology.heading')}>
        <ReactFlowProvider>
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            nodeTypes={nodeTypes}
            forceColorMode={colorMode}
            fitView
            fitViewOptions={{ padding: '4.5%' }}
            minZoom={0.2}
            maxZoom={4}
            proOptions={{ hideAttribution: true }}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
    </div>
  )
}
