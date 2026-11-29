import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import '@/i18n'
import { SwitchNode } from './SwitchNode'

describe('SwitchNode', () => {
  it('appends the SU/rail label to the aria-label', () => {
    const props = {
      data: { model: 'QM9700', role: 'leaf', usedPorts: 1, totalPorts: 64, label: 'SU 1 · R3' },
    } as unknown as Parameters<typeof SwitchNode>[0]
    render(<ReactFlowProvider><SwitchNode {...props} /></ReactFlowProvider>)
    expect(screen.getByRole('button').getAttribute('aria-label')).toContain('SU 1 · R3')
  })
})
