import { BOMPanel } from './BOMPanel'
import { FCBOMPanel } from './fc/FCBOMPanel'
import { ConvergedBOMPanel } from './converged/ConvergedBOMPanel'
import { HPCBOMPanel } from './hpc/HPCBOMPanel'
import type { AppMode } from '@/domain/schemas/mode'

interface ResultsPageProps {
  mode: AppMode
}

export function ResultsPage({ mode }: ResultsPageProps) {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      {mode === 'fc' ? <FCBOMPanel /> : mode === 'converged' ? <ConvergedBOMPanel /> : mode === 'hpc' ? <HPCBOMPanel /> : <BOMPanel />}
    </div>
  )
}
