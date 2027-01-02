/**
 * Diagram pictures for the PDF. Each picture is stored against the BOM object it was drawn from,
 * so an export never shows the diagram of another design: no picture is better than a wrong one.
 */
import { type RefObject, useEffect, useRef } from 'react'
import { useReactFlow } from '@xyflow/react'
import { TOPOLOGY_CAPTURE_BG, captureTopologyPng } from './captureTopologyPng'

type Slot = 'main' | 'A' | 'B'

const pictures = new WeakMap<object, Partial<Record<Slot, string>>>()

/** The picture drawn from exactly this BOM, if its diagram has been viewed. */
export const getTopologyPng = (bom: object | null | undefined, slot: Slot = 'main'): string | undefined =>
  bom ? pictures.get(bom)?.[slot] : undefined

/**
 * Captures the diagram of `bom` once it has settled; attach the returned ref around the ReactFlow.
 * Must run inside a ReactFlowProvider.
 */
export function useTopologyCapture(
  bom: object | null,
  theme: 'light' | 'dark',
  slot: Slot = 'main',
): RefObject<HTMLDivElement | null> {
  const rfInstance = useReactFlow()
  const rootRef = useRef<HTMLDivElement>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: a theme change redraws the diagram
  useEffect(() => {
    if (!bom) return
    const timer = setTimeout(async () => {
      if (!rootRef.current) return
      try {
        const png = await captureTopologyPng(rfInstance, rootRef.current, TOPOLOGY_CAPTURE_BG)
        pictures.set(bom, { ...pictures.get(bom), [slot]: png })
      } catch {
        // The PDF then says the diagram is not available
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [bom, theme, slot, rfInstance])

  return rootRef
}
