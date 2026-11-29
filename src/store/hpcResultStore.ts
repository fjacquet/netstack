/**
 * HPC result store: derived from hpcInputStore via a module-level subscription (never persisted).
 */
import { create } from 'zustand'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'
import { useHPCInputStore } from './hpcInputStore'

interface HPCResultState {
  bom: HPCBOM | null
  violations: HPCBOM['violations']
  advisories: HPCBOM['advisories']
}

export const useHPCResultStore = create<HPCResultState>()(() => ({
  bom: null,
  violations: [],
  advisories: [],
}))

function recompute(input: HPCBOM['input']): void {
  try {
    const bom = calculateHPCBOM(input)
    useHPCResultStore.setState({ bom, violations: bom.violations, advisories: bom.advisories })
  } catch {
    // Invalid input: clear the result so a stale BOM cannot be exported
    useHPCResultStore.setState({ bom: null, violations: [], advisories: [] })
  }
}

useHPCInputStore.subscribe((state) => recompute(state.input))
recompute(useHPCInputStore.getState().input)
