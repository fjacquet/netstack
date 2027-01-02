import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import '@/i18n'
import { SwitchNode } from './SwitchNode'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { applyRailPreset } from '@/domain/catalog/hpc-rail-presets'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { buildHPCTopologyGraph } from '../hpc/buildHPCTopologyGraph'
import type { SwitchNodeData } from '../types'
import { getSaturationBorderClass } from '../utils/saturation'

const renderNode = (data: Partial<SwitchNodeData>) => {
  const props = { data: { model: 'X', usedPorts: 1, totalPorts: 64, ...data } } as unknown as Parameters<typeof SwitchNode>[0]
  render(<ReactFlowProvider><SwitchNode {...props} /></ReactFlowProvider>)
  return screen.getAllByRole('button').at(-1) as HTMLElement
}

describe('SwitchNode', () => {
  it('appends the SU/rail label to the aria-label', () => {
    const props = {
      data: { model: 'QM9700', role: 'leaf', usedPorts: 1, totalPorts: 64, label: 'SU 1 · R3' },
    } as unknown as Parameters<typeof SwitchNode>[0]
    render(<ReactFlowProvider><SwitchNode {...props} /></ReactFlowProvider>)
    expect(screen.getByRole('button').getAttribute('aria-label')).toContain('SU 1 · R3')
  })

  it('colours leaf with the role gradient and keeps the saturation border', () => {
    const leaf = renderNode({ role: 'leaf', usedPorts: 64 })
    expect(leaf.className).toContain('role-gradient-leaf')
    expect(leaf.className).toContain('border-')
  })

  it('an existing switch with known ports still shows how full it is', () => {
    const spine = renderNode({ role: 'spine', status: 'existing', usedPorts: 34, totalPorts: 32 })
    expect(spine).toHaveTextContent('34/32 ports')
    expect(spine.className).toContain(getSaturationBorderClass(34, 32))
    expect(renderNode({ role: 'aggregation', status: 'existing', usedPorts: 0, totalPorts: 0 })).not.toHaveTextContent('ports')
  })

  it('colours spine with the spine gradient', () => {
    expect(renderNode({ role: 'spine' }).className).toContain('role-gradient-spine')
  })

  it.each([
    ['rail core', { ...DEFAULT_HPC_INPUT, targetNodes: 512, quoteNodes: 512, compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100') }, 'core'],
    ['Dragonfly spine', { ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } }, 'spine'],
  ])('%s node renders the spine gradient', (_n, input, role) => {
    const node = buildHPCTopologyGraph(calculateHPCBOM(input), 'compute').nodes.find((x) => (x.data as SwitchNodeData).role === role)
    expect(node).toBeDefined()
    expect(renderNode(node!.data as SwitchNodeData).className).toContain('role-gradient-spine')
  })
})
