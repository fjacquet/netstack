import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import '@/i18n'
import { HPCBOMPanel } from './HPCBOMPanel'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useHPCInputStore } from '@/store/hpcInputStore'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { applyRailPreset } from '@/domain/catalog/hpc-rail-presets'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import type { HPCAdvisory, HPCConstraintViolation } from '@/domain/schemas/hpc-bom'

const renderPanel = () => render(<TooltipProvider><HPCBOMPanel /></TooltipProvider>)

describe('HPCBOMPanel', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('default input: 8 leafs to order, 16 target spines', () => {
    renderPanel()
    expect(screen.getByTestId('compute-leafs-toOrder').textContent).toBe('8')
    expect(screen.getByTestId('compute-spines-target').textContent).toBe('16')
  })

  it('names the leaf and spine models in the role cells', () => {
    renderPanel()
    const card = screen.getByTestId('hpc-fabric-compute')
    expect(within(card).getAllByText('QM9700').length).toBe(2)
  })

  it('quoteNodes 0 hides the frontend section', () => {
    act(() => useHPCInputStore.getState().setInput({ quoteNodes: 0 }))
    renderPanel()
    expect(screen.queryByTestId('hpc-frontend')).toBeNull()
  })

  it('default input shows the frontend section', () => {
    renderPanel()
    expect(screen.getByTestId('hpc-frontend')).toBeTruthy()
  })

  it('HPC_RECABLING_REQUIRED renders amber (warning), not red', () => {
    renderPanel()
    act(() =>
      useHPCResultStore.setState({
        advisories: [{ code: 'HPC_RECABLING_REQUIRED', fabric: 'compute', spinesThisPhase: 8, targetSpines: 16 }],
      })
    )
    const alert = screen.getByTestId('hpc-advisories').querySelector('[role="alert"]') as HTMLElement
    expect(alert.className).toContain('38_92%_50%')
    expect(alert.className).not.toContain('destructive')
    expect(within(alert).getByText(/8/)).toBeTruthy()
  })

  it('HPC_NODE_COUNT_EXCEEDS_TARGET renders red (destructive)', () => {
    renderPanel()
    act(() =>
      useHPCResultStore.setState({
        violations: [{ code: 'HPC_NODE_COUNT_EXCEEDS_TARGET', targetNodes: 10, deployedNodes: 8, quoteNodes: 5 }],
      })
    )
    const alert = screen.getByTestId('hpc-violations').querySelector('[role="alert"]') as HTMLElement
    expect(alert.className).toContain('destructive')
  })

  const violations: HPCConstraintViolation[] = [
    { code: 'HPC_NODE_COUNT_EXCEEDS_TARGET', targetNodes: 10, deployedNodes: 8, quoteNodes: 5 },
    { code: 'HPC_SWITCH_TECH_MISMATCH', fabric: 'compute', modelId: 'QM9700', tech: 'ethernet' },
    { code: 'HPC_SPEED_UNSUPPORTED', fabric: 'storage', modelId: 'QM9700', speedGbps: 800 },
    { code: 'HPC_FABRIC_CAPACITY_EXCEEDED', fabric: 'compute', endpoints: 5000, maxEndpoints: 2048 },
    { code: 'HPC_PLANE_SPLIT_UNEVEN', fabric: 'compute', linksPerNode: 1, planes: 2 },
    { code: 'HPC_RAIL_POD_LIMIT', fabric: 'compute', pods: 65, maxPods: 64 },
  ]
  const advisories: HPCAdvisory[] = [
    { code: 'HPC_RECABLING_REQUIRED', fabric: 'compute', spinesThisPhase: 8, targetSpines: 16 },
    { code: 'HPC_REACH_EXCEEDED', fabric: 'compute', tier: 'leaf-upper', medium: 'dac', distanceM: 15, maxReachM: 3 },
    { code: 'HPC_UNVERIFIED_CATALOG', modelId: 'X' },
    { code: 'HPC_SPINE_ROUNDING', fabric: 'compute', requiredSpines: 5, roundedSpines: 8, uplinksPerLeaf: 32 },
    { code: 'HPC_RAIL_PARTIAL_SU', fabric: 'compute', nodes: 40, suNodes: 32, freeSlots: 24 },
  ]

  it.each([...violations, ...advisories])('$code renders with no raw interpolation placeholder', (item) => {
    renderPanel()
    act(() => useHPCResultStore.setState(item.code in Object.fromEntries(violations.map((v) => [v.code, 1])) ? { violations: [item as HPCConstraintViolation] } : { advisories: [item as HPCAdvisory] }))
    const alert = screen.getAllByRole('alert').at(-1) as HTMLElement
    expect(alert.textContent).not.toContain('{{')
    expect(alert.textContent).not.toContain('hpc.bom')
  })

  it('3-level fabric shows the aggregations row; 2-level does not', () => {
    const { rerender } = renderPanel()
    expect(screen.queryByTestId('compute-aggregations-toOrder')).toBeNull()
    const bom = useHPCResultStore.getState().bom!
    act(() => useHPCResultStore.setState({ bom: { ...bom, compute: { ...bom.compute!, levels: 3 } } }))
    rerender(<TooltipProvider><HPCBOMPanel /></TooltipProvider>)
    expect(screen.getByTestId('compute-aggregations-toOrder')).toBeTruthy()
  })

  it('storage section appears when a storage fabric is present', () => {
    renderPanel()
    expect(screen.queryByTestId('hpc-fabric-storage')).toBeNull()
    const bom = useHPCResultStore.getState().bom!
    act(() => useHPCResultStore.setState({ bom: { ...bom, storage: { ...bom.compute!, fabric: 'storage' } } }))
    expect(screen.getByTestId('hpc-fabric-storage')).toBeTruthy()
  })

  it('UFM row is hidden when all UFM counts are 0', () => {
    renderPanel()
    expect(screen.queryByTestId('compute-ufmAppliances-toOrder')).toBeNull()
  })

  it('Ethernet frontend violations still render', () => {
    renderPanel()
    act(() => useHPCResultStore.setState({ violations: [{ code: 'LEAF_PORT_SATURATION', required: 60, available: 48 }] }))
    expect(screen.getByText(/60/, { selector: '[role="alert"] *' })).toBeTruthy()
  })

  describe('rail-optimized', () => {
    const h100 = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT, targetNodes: 128, quoteNodes: 128,
      compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
    })

    it('shows the rail badge', () => {
      renderPanel()
      act(() => useHPCResultStore.setState({ bom: h100 }))
      expect(screen.getByText('Rail-optimized · 4 SU · 8 rails')).toBeTruthy()
    })

    it('3 levels: Leaf / Spine / Core rows and the pods badge', () => {
      const core = calculateHPCBOM({
        ...DEFAULT_HPC_INPUT, targetNodes: 512, quoteNodes: 512,
        compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, 'dgx-h100'),
      })
      renderPanel()
      act(() => useHPCResultStore.setState({ bom: core }))
      const card = screen.getByTestId('hpc-fabric-compute')
      expect(within(card).getByText('Core')).toBeTruthy()
      expect(within(card).queryByText('Aggregation')).toBeNull()
      expect(within(card).getByText('Spine')).toBeTruthy()
      expect(within(card).getByText('4 pods · 32 core groups')).toBeTruthy()
      expect(within(card).getByText('Leaf to spine')).toBeTruthy()
      expect(within(card).getByText('Spine to core')).toBeTruthy()
    })

    it('fat-tree 3 levels keeps Leaf / Aggregation / Spine', () => {
      renderPanel()
      act(() => useHPCResultStore.setState({ bom: calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096 }) }))
      const card = screen.getByTestId('hpc-fabric-compute')
      expect(within(card).getByText('Aggregation')).toBeTruthy()
      expect(within(card).queryByText('Core')).toBeNull()
      expect(within(card).queryByText('Spine to core')).toBeNull()
    })

    it('fat-tree: no rail badge', () => {
      renderPanel()
      expect(screen.queryByText(/Rail-optimized/)).toBeNull()
    })
  })

  describe('planes', () => {
    const twoPlanes = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      compute: { ...DEFAULT_HPC_INPUT.compute, nicModel: 'CX8-C8180', planes: 2, nodeLeafMedium: 'optics' },
    })

    it('2 planes: badge, total and per-plane line', () => {
      renderPanel()
      act(() => useHPCResultStore.setState({ bom: twoPlanes }))
      expect(screen.getByText('2 planes')).toBeTruthy()
      const cell = screen.getByTestId('compute-leafs-target')
      expect(cell.textContent).toContain('64')
      expect(cell.textContent).toContain('32 per plane × 2')
    })

    it('2 planes: zero count gets no per-plane line, target keeps it', () => {
      renderPanel()
      const c = twoPlanes.compute!
      const zeroExisting = { ...twoPlanes, compute: { ...c, existing: { ...c.existing, leafs: 0, spines: 0 } } }
      act(() => useHPCResultStore.setState({ bom: zeroExisting }))
      expect(screen.getByTestId('compute-leafs-existing').textContent).not.toMatch(/per plane/)
      expect(screen.getByTestId('compute-leafs-target').textContent).toContain('32 per plane × 2')
    })

    it('1 plane: no badge, no per-plane text', () => {
      renderPanel()
      expect(screen.queryByText(/planes?$/)).toBeNull()
      expect(screen.queryByText(/per plane/)).toBeNull()
    })
  })
})

describe('HPCBOMPanel Dragonfly+', () => {
  const df = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } })
  it('badge, Leaf and Spine rows only, global tier', () => {
    renderPanel()
    act(() => useHPCResultStore.setState({ bom: df }))
    const card = screen.getByTestId('hpc-fabric-compute')
    expect(within(card).getByText('Dragonfly+ · 4 groups · 32 leafs × 32 spines · 341 links per group pair · global 1.00:1')).toBeTruthy()
    expect(within(card).queryByText('Aggregation')).toBeNull()
    expect(within(card).getByText('Leaf')).toBeTruthy()
    expect(within(card).getByText('Spine')).toBeTruthy()
    const row = within(card).getByText('Global (group to group)').closest('tr')!
    expect(within(row).getAllByText('2046').length).toBeGreaterThan(0)
    expect(within(card).getByText('Leaf to spine')).toBeTruthy()
    expect(within(card).queryByText('Leaf to upper tier')).toBeNull()
    expect(within(card).queryByText(/Rail-optimized/)).toBeNull()
  })
  it('badge shows a dash, not infinity, when spines have no global port', () => {
    const bom = structuredClone(df)
    bom.compute!.dragonfly!.globalPortsPerGroup = 0
    renderPanel()
    act(() => useHPCResultStore.setState({ bom }))
    const card = screen.getByTestId('hpc-fabric-compute')
    expect(within(card).getByText(/global —:1/)).toBeTruthy()
  })

  it('KPI tiles come from the BOM', () => {
    renderPanel()
    const { bom } = useHPCResultStore.getState()
    const fabrics = [bom!.compute, bom!.storage].filter((f) => f !== null)
    const sum = (f: (x: NonNullable<typeof fabrics[number]>) => number) => String(fabrics.reduce((a, x) => a + f(x), 0))
    const tile = (label: string) =>
      (screen.getByText(label).closest('[data-testid="kpi-tile"]') as HTMLElement).querySelector('.text-xl')?.textContent
    expect(tile('Leaf to order')).toBe(sum((x) => x.toOrder.leafs))
    expect(tile('Upper tier to order')).toBe(sum((x) => x.toOrder.aggregations + x.toOrder.spines))
    expect(tile('NIC optics to order')).toBe(sum((x) => x.toOrder.cabling.reduce((a, c) => a + c.nicTransceivers, 0)))
    expect(tile('Links to order')).toBe(sum((x) => x.toOrder.cabling.reduce((a, c) => a + c.links, 0)))
  })
})
