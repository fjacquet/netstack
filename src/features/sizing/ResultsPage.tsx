import { BOMPanel } from './BOMPanel'
import { FCBOMPanel } from './fc/FCBOMPanel'
import { ConvergedBOMPanel } from './converged/ConvergedBOMPanel'
import type { AppMode } from '@/domain/schemas/mode'
import { PlaceholderTab } from '@/features/placeholder/PlaceholderTab'

interface ResultsPageProps {
  mode: AppMode
}

export function ResultsPage({ mode }: ResultsPageProps) {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      {mode === 'fc' ? <FCBOMPanel /> : mode === 'converged' ? <ConvergedBOMPanel /> : mode === 'hpc' ? (
        <PlaceholderTab headingKey="results.heading" bodyKey="results.placeholder" phase={9} icon="export" />
      ) : <BOMPanel />}
    </div>
  )
}
