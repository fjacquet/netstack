import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import { FCSwitchNode } from './FCTopologyCanvas'

describe('FCSwitchNode', () => {
  it('has both link ends, without which no ISL is drawn', () => {
    const data = { model: 'G720', fabric: 'A', usedPorts: 1, totalPorts: 64, islPorts: 4 } as const
    const { container } = render(<ReactFlowProvider><FCSwitchNode data={data} /></ReactFlowProvider>)
    expect(container.querySelectorAll('.react-flow__handle.source')).toHaveLength(1)
    expect(container.querySelectorAll('.react-flow__handle.target')).toHaveLength(1)
  })
})
