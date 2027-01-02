import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactFlowInstance } from '@xyflow/react'
import { toPng } from 'html-to-image'
import { TOPOLOGY_CAPTURE_BG, captureTopologyPng } from './captureTopologyPng'

vi.mock('html-to-image', () => ({ toPng: vi.fn(() => Promise.resolve('data:png')) }))

const canvas = (id: string) => {
  const root = document.createElement('div')
  root.innerHTML = `<div class="react-flow__viewport" id="${id}"></div>`
  document.body.append(root)
  return root
}
const instanceWith = (width: number, height: number) =>
  ({ getNodes: () => [], getNodesBounds: () => ({ x: 0, y: 0, width, height }) }) as unknown as ReactFlowInstance

describe('captureTopologyPng', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.mocked(toPng).mockClear()
  })

  it('captures on white so PDF export is theme independent', () => {
    expect(TOPOLOGY_CAPTURE_BG).toBe('#ffffff')
  })

  it('captures the diagram inside the given element, not the first one on the page', async () => {
    canvas('first')
    await captureTopologyPng(instanceWith(700, 400), canvas('second'), '#fff')
    expect((vi.mocked(toPng).mock.calls[0][0] as HTMLElement).id).toBe('second')
  })

  it('zooms out enough for a very wide design to fit', async () => {
    await captureTopologyPng(instanceWith(16000, 500), canvas('wide'), '#fff')
    const transform = vi.mocked(toPng).mock.calls[0][1]?.style?.transform ?? ''
    expect(Number(/scale\(([\d.]+)\)/.exec(transform)?.[1])).toBeLessThanOrEqual(800 / 16000)
  })
})
