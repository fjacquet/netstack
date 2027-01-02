import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  useReactFlow,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { useTheme } from '@/components/theme-provider'
import { buildFCTopologyGraph } from './utils/buildFCTopologyGraph'
import { useTopologyCapture } from '../utils/topologyCapture'
import type { FCSwitchNodeData } from '../types'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'

// Fabric node gradients
const FABRIC_COLORS = {
  A: {
    nodeBg: 'role-gradient-fc',
  },
  B: {
    nodeBg: 'role-gradient-fcb',
  },
} as const

// Minimal FC switch node — renders model + port utilization text
// Uses fabric color from data.fabric
export function FCSwitchNode({ data }: { data: FCSwitchNodeData }) {
  const colors = FABRIC_COLORS[data.fabric]
  return (
    <div
      className={`px-3 py-2 rounded border border-white/20 text-xs font-mono min-w-[80px] ${colors.nodeBg}`}
    >
      {/* Both ends on top: neighbours get short arcs, the closing link of the ring one wide arc */}
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Top} />
      <div className="font-semibold">{data.model}</div>
      <div className="text-white/80">
        {data.usedPorts}/{data.totalPorts}p
      </div>
      {data.islPorts > 0 && (
        <div className="text-white/80">{data.islPorts} ISL</div>
      )}
    </div>
  )
}

// CRITICAL: fcNodeTypes must be defined at MODULE LEVEL — never inside the component.
// Defining inside the component causes React Flow to re-register on every render
// leading to infinite layout recalculations and flickering.
const fcNodeTypes = { fcSwitchNode: FCSwitchNode }

interface FCTopologyCanvasProps {
  fabric: 'A' | 'B'
  bom: FCNetworkBOM
}

// The inner canvas must be inside ReactFlowProvider (provided by FCTopologyTab)
export function FCTopologyCanvas({ fabric, bom }: FCTopologyCanvasProps) {
  const { theme } = useTheme()
  const rfInstance = useReactFlow()

  // Resolve theme to 'dark' | 'light' for ReactFlow colorMode prop
  const resolvedTheme = useMemo((): 'dark' | 'light' => {
    if (theme === 'dark') return 'dark'
    if (theme === 'light') return 'light'
    // 'system' — check media query
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }, [theme])

  // Build the initial graph for this specific fabric from BOM
  const initialGraph = useMemo(() => {
    const result = buildFCTopologyGraph(bom)
    return fabric === 'A' ? result.fabricA : result.fabricB
  }, [bom, fabric])

  const [nodes, setNodes] = useState<Node<FCSwitchNodeData>[]>(initialGraph.nodes)
  const [edges, setEdges] = useState<Edge[]>(initialGraph.edges)

  // Update graph when BOM changes
  useEffect(() => {
    const result = buildFCTopologyGraph(bom)
    const subgraph = fabric === 'A' ? result.fabricA : result.fabricB
    setNodes(subgraph.nodes)
    setEdges(subgraph.edges)
  }, [bom, fabric])

  const captureRef = useTopologyCapture(bom, resolvedTheme, fabric)

  // Expose fit view and reset via custom events so FCTopologyTab toolbar can call them
  // IMPORTANT: Use fc-topology:action-a / fc-topology:action-b namespaces
  // NOT 'topology:action' — prevents cross-interference with the Ethernet canvas
  const eventName = fabric === 'A' ? 'fc-topology:action-a' : 'fc-topology:action-b'

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ action: string }>).detail
      if (detail.action === 'fitView') {
        rfInstance.fitView({ padding: '4.5%', duration: 300 })
      } else if (detail.action === 'resetLayout') {
        const result = buildFCTopologyGraph(bom)
        const subgraph = fabric === 'A' ? result.fabricA : result.fabricB
        setNodes(subgraph.nodes)
        setEdges(subgraph.edges)
        setTimeout(() => rfInstance.fitView({ padding: '4.5%', duration: 300 }), 50)
      }
    }
    window.addEventListener(eventName, handler)
    return () => window.removeEventListener(eventName, handler)
  }, [rfInstance, bom, fabric, eventName])

  return (
    <div ref={captureRef} className="relative h-full w-full" aria-label={`FC Fabric ${fabric} topology diagram`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={fcNodeTypes}
        forceColorMode={resolvedTheme}
        style={{ background: 'transparent' }}
        fitView
        fitViewOptions={{ padding: '4.5%' }}
        minZoom={0.2}
        maxZoom={4}
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
