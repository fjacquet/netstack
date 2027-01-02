import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { getTopologyPng, useTopologyCapture } from './topologyCapture'

let shot = 0
vi.mock('@xyflow/react', () => ({ useReactFlow: () => ({}) }))
vi.mock('./captureTopologyPng', () => ({
  TOPOLOGY_CAPTURE_BG: '#ffffff',
  captureTopologyPng: vi.fn(() => Promise.resolve(`png-${++shot}`)),
}))

function Canvas({ bom, slot }: { bom: object | null; slot?: 'main' | 'A' | 'B' }) {
  return <div ref={useTopologyCapture(bom, 'light', slot)} />
}
const settle = () => act(() => vi.advanceTimersByTimeAsync(600))

describe('topology pictures for the PDF', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('belong to the BOM they were drawn from', async () => {
    const before = {}
    const after = {}
    render(<Canvas bom={before} />)
    await settle()
    expect(getTopologyPng(before)).toMatch(/^png-/)
    expect(getTopologyPng(after)).toBeUndefined()
    expect(getTopologyPng(null)).toBeUndefined()
  })

  it('follow the BOM when it changes while the diagram is open', async () => {
    const [before, after] = [{}, {}]
    const view = render(<Canvas bom={before} />)
    await settle()
    view.rerender(<Canvas bom={after} />)
    await settle()
    expect(getTopologyPng(after)).not.toBe(getTopologyPng(before))
  })

  it('keep the two fabrics apart', async () => {
    const bom = {}
    render(<><Canvas bom={bom} slot="A" /><Canvas bom={bom} slot="B" /></>)
    await settle()
    expect(getTopologyPng(bom, 'A')).not.toBe(getTopologyPng(bom, 'B'))
    expect(getTopologyPng(bom)).toBeUndefined()
  })
})
