import { describe, expect, it, beforeEach, beforeAll, afterAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n'
import { HPCInputAccordion } from './HPCInputAccordion'
import { useHPCInputStore } from '@/store/hpcInputStore'
import { HPCBOMPanel } from '@/features/sizing/hpc/HPCBOMPanel'
import { TooltipProvider } from '@/components/ui/tooltip'
import { HPCSizingInputSchema } from '@/domain/schemas/hpc-input'
import { HPC_NIC_CATALOG, normalizeFabric, speedsFor } from '@/domain/catalog/hpc'

// jsdom lacks the pointer-capture and scroll APIs Radix Select calls when opening
const STUBS = { hasPointerCapture: () => false, setPointerCapture: () => {}, releasePointerCapture: () => {}, scrollIntoView: () => {} }
const saved: Record<string, unknown> = {}
beforeAll(() => {
  for (const k of Object.keys(STUBS)) saved[k] = (Element.prototype as unknown as Record<string, unknown>)[k]
  Object.assign(Element.prototype, STUBS)
})
afterAll(() => {
  for (const k of Object.keys(STUBS)) {
    if (saved[k] === undefined) delete (Element.prototype as unknown as Record<string, unknown>)[k]
    else (Element.prototype as unknown as Record<string, unknown>)[k] = saved[k]
  }
})

describe('HPCInputAccordion', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('shows cabled ports per NIC only for multi-cage NICs', () => {
    const setNic = (nicModel: 'P2100G' | 'P1400GD') =>
      useHPCInputStore.getState().setInput({ compute: normalizeFabric({ ...useHPCInputStore.getState().input.compute, tech: 'ethernet', nicModel, leafModel: 'SN5600', spineModel: 'SN5600', linkSpeedGbps: 100 }) })
    setNic('P2100G')
    const { unmount } = render(<HPCInputAccordion />)
    expect(screen.getByLabelText('Cabled ports per NIC')).toBeTruthy()
    unmount()
    setNic('P1400GD')
    render(<HPCInputAccordion />)
    expect(screen.queryByLabelText('Cabled ports per NIC')).toBeNull()
  })

  it('renders the Target nodes field', () => {
    render(<HPCInputAccordion />)
    expect(screen.getByLabelText('Target nodes')).toBeTruthy()
  })

  it('editing target nodes updates the store', () => {
    render(<HPCInputAccordion />)
    fireEvent.change(screen.getByLabelText('Target nodes'), { target: { value: '512' } })
    expect(useHPCInputStore.getState().input.targetNodes).toBe(512)
  })

  it('toggling storage on copies compute, off sets null', () => {
    render(<HPCInputAccordion />)
    const toggle = screen.getByLabelText('Enable storage fabric')
    fireEvent.click(toggle)
    expect(useHPCInputStore.getState().input.storage).toEqual(useHPCInputStore.getState().input.compute)
    fireEvent.click(toggle)
    expect(useHPCInputStore.getState().input.storage).toBeNull()
  })

  it('storage off hides storage fabric fields', () => {
    render(<HPCInputAccordion />)
    expect(screen.queryByText('Blocking ratio (down:up)', { selector: 'label[for="hpc-s-blocking"]' })).toBeNull()
    fireEvent.click(screen.getByLabelText('Enable storage fabric'))
    expect(document.getElementById('hpc-s-blocking')).not.toBeNull()
  })

  it('clamps out-of-range numbers and rounds integers before persisting', () => {
    render(<HPCInputAccordion />)
    const f = screen.getByLabelText('NICs per node')
    fireEvent.change(f, { target: { value: '99' } })
    expect(useHPCInputStore.getState().input.compute.nicsPerNode).toBe(16)
    fireEvent.change(f, { target: { value: '-5' } })
    expect(useHPCInputStore.getState().input.compute.nicsPerNode).toBe(1)
    fireEvent.change(f, { target: { value: '2.6' } })
    expect(useHPCInputStore.getState().input.compute.nicsPerNode).toBe(3)
  })

  it('can be cleared, then retyped; blur restores the stored value', () => {
    render(<HPCInputAccordion />)
    const f = screen.getByLabelText('Target nodes') as HTMLInputElement
    const before = useHPCInputStore.getState().input.targetNodes
    fireEvent.change(f, { target: { value: '' } })
    expect(f.value).toBe('')
    expect(useHPCInputStore.getState().input.targetNodes).toBe(before)
    fireEvent.change(f, { target: { value: '300' } })
    expect(useHPCInputStore.getState().input.targetNodes).toBe(300)
    fireEvent.change(f, { target: { value: '' } })
    fireEvent.blur(f)
    expect(f.value).toBe('300')
  })

  const open = (id: string) => {
    fireEvent.pointerDown(document.getElementById(id)!, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    return screen.queryAllByRole('option').map((o) => o.textContent ?? '')
  }
  const compute = () => useHPCInputStore.getState().input.compute

  it('IB mode lists no Broadcom NIC', () => {
    useHPCInputStore.getState().setInput({ compute: { ...compute(), tech: 'infiniband', nicModel: 'CX7-OSFP' } })
    render(<HPCInputAccordion />)
    const opts = open('hpc-node-nic')
    expect(opts.some((o) => o.startsWith('NVIDIA CX7'))).toBe(true)
    expect(opts.some((o) => o.startsWith('Broadcom'))).toBe(false)
  })

  it('speed select lists only common speeds', () => {
    render(<HPCInputAccordion />)
    const expected = speedsFor(compute()).map((s) => `${s}G`)
    expect(open('hpc-c-speed')).toEqual(expected)
  })

  it('changing NIC to one lacking the current speed resets the speed', () => {
    const lacking = (Object.keys(HPC_NIC_CATALOG) as (keyof typeof HPC_NIC_CATALOG)[]).find(
      (id) => HPC_NIC_CATALOG[id].modes.ethernet && !HPC_NIC_CATALOG[id].modes.ethernet.some((m) => m.speedGbps === 800),
    )!
    useHPCInputStore.getState().setInput({ compute: { ...compute(), tech: 'ethernet', nicModel: 'CX8-C8180', leafModel: 'Z9864F-ON', spineModel: 'Z9864F-ON', linkSpeedGbps: 800 } })
    render(<HPCInputAccordion />)
    expect(compute().linkSpeedGbps).toBe(800)
    fireEvent.pointerDown(document.getElementById('hpc-node-nic')!, { button: 0, pointerType: 'mouse' })
    fireEvent.click(screen.getByRole('option', { name: new RegExp(lacking) }))
    expect(compute().nicModel).toBe(lacking)
    expect(speedsFor(compute())).toContain(compute().linkSpeedGbps)
    expect(compute().linkSpeedGbps).not.toBe(800)
  })

  it('planes select lists 1/2/4/8, defaults to 1, and each fabric has its own', () => {
    useHPCInputStore.getState().setInput({ storage: { ...compute() } })
    render(<HPCInputAccordion />)
    expect(document.getElementById('hpc-c-planes')!.textContent).toBe('1')
    expect(open('hpc-c-planes')).toEqual(['1', '2', '4', '8'])
    fireEvent.click(screen.getByRole('option', { name: '2' }))
    expect(compute().planes).toBe(2)
    expect(useHPCInputStore.getState().input.storage?.planes).toBeUndefined()
    expect(document.getElementById('hpc-s-planes')).toBeTruthy()
  })

  it('keeps planes when the NIC changes and surfaces the uneven split', () => {
    useHPCInputStore.getState().setInput({ compute: { ...compute(), tech: 'ethernet', nicModel: 'CX8-C8180', leafModel: 'Z9864F-ON', spineModel: 'Z9864F-ON', linkSpeedGbps: 400, nicsPerNode: 1, cabledCagesPerNic: undefined, planes: 2 } })
    render(<TooltipProvider><HPCInputAccordion /><HPCBOMPanel /></TooltipProvider>)
    fireEvent.pointerDown(document.getElementById('hpc-node-nic')!, { button: 0, pointerType: 'mouse' })
    fireEvent.click(screen.getByRole('option', { name: /CX7-OSFP/ }))
    expect(compute().nicModel).toBe('CX7-OSFP')
    expect(document.getElementById('hpc-c-planes')!.textContent).toBe('2')
    expect(screen.getByTestId('hpc-violations').textContent).toMatch(/cannot be split evenly over 2 planes/)
  })
  describe('rail-optimized architecture', () => {
    const pick = (id: string, name: string) => {
      open(id)
      fireEvent.click(screen.getByRole('option', { name }))
    }

    it('compute has an Architecture select defaulting to Fat-tree; storage has none', () => {
      useHPCInputStore.getState().setInput({ storage: { ...compute() } })
      render(<HPCInputAccordion />)
      expect(document.getElementById('hpc-c-arch')!.textContent).toBe('Fat-tree')
      expect(document.getElementById('hpc-s-arch')).toBeNull()
      expect(screen.queryByLabelText('Nodes per SU')).toBeNull()
    })

    it('choosing Rail-optimized sets rail and shows the SU fields', () => {
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Rail-optimized')
      expect(compute().rail).toEqual({ suNodes: 32 })
      expect(screen.getByLabelText('Reference architecture')).toBeTruthy()
      expect(screen.getByLabelText('Nodes per SU')).toBeTruthy()
      expect(screen.getByLabelText('SUs per rail leaf')).toBeTruthy()
    })

    it('a preset sets the fabric but not the node counts; editing an SU field shows Custom', () => {
      render(<HPCInputAccordion />)
      const target = useHPCInputStore.getState().input.targetNodes
      pick('hpc-c-arch', 'Rail-optimized')
      pick('hpc-c-preset', 'NVL72 GB300 Spectrum-X')
      expect(compute()).toMatchObject({ planes: 2, linkSpeedGbps: 400, leafModel: 'SN5600', rail: { suNodes: 18, susPerRailLeaf: 2 } })
      expect(useHPCInputStore.getState().input.targetNodes).toBe(target)
      expect(document.getElementById('hpc-c-preset')!.textContent).toBe('NVL72 GB300 Spectrum-X')
      fireEvent.change(screen.getByLabelText('Nodes per SU'), { target: { value: '20' } })
      expect(compute().rail).toEqual({ suNodes: 20, susPerRailLeaf: 2 })
      expect(document.getElementById('hpc-c-preset')!.textContent).toBe('Custom')
    })

    it('SUs per rail leaf = 0 drops the cap and keeps the input valid', () => {
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Rail-optimized')
      pick('hpc-c-preset', 'NVL72 GB300 Spectrum-X')
      fireEvent.change(screen.getByLabelText('SUs per rail leaf'), { target: { value: '0' } })
      expect(compute().rail).toEqual({ suNodes: 18 })
      expect(compute().rail?.susPerRailLeaf).toBeUndefined()
      expect(HPCSizingInputSchema.safeParse(useHPCInputStore.getState().input).success).toBe(true)
    })

    it('the GB200 preset sets Leafs per pod; 0 drops it, caps at spine radix / 2 and shows Custom', () => {
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Rail-optimized')
      pick('hpc-c-preset', 'DGX GB200 SuperPOD')
      expect(compute().rail).toEqual({ suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 })
      expect((screen.getByLabelText('Leafs per pod') as HTMLInputElement).value).toBe('8')
      fireEvent.change(screen.getByLabelText('Leafs per pod'), { target: { value: '99' } })
      expect(compute().rail?.podLeafs).toBe(32) // QM9700 at 400G: 64 ports, floor(64 / 2)
      fireEvent.change(screen.getByLabelText('Leafs per pod'), { target: { value: '0' } })
      expect(compute().rail).toEqual({ suNodes: 18, susPerRailLeaf: 1 })
      expect(HPCSizingInputSchema.safeParse(useHPCInputStore.getState().input).success).toBe(true)
      expect(document.getElementById('hpc-c-preset')!.textContent).toBe('Custom')
    })

    it('choosing Fat-tree removes rail', () => {
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Rail-optimized')
      pick('hpc-c-arch', 'Fat-tree')
      expect(compute().rail).toBeUndefined()
    })
  })

  describe('Dragonfly+ architecture', () => {
    const pick = (id: string, name: string) => {
      open(id)
      fireEvent.click(screen.getByRole('option', { name }))
    }

    it('choosing Dragonfly+ sets dragonfly, clears rail and shows two automatic fields', () => {
      useHPCInputStore.getState().setInput({ compute: { ...compute(), rail: { suNodes: 32 } } })
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Dragonfly+')
      expect(compute().dragonfly).toEqual({})
      expect(compute().rail).toBeUndefined()
      expect((screen.getByLabelText('Leafs per group') as HTMLInputElement).value).toBe('0')
      expect((screen.getByLabelText('Spines per group') as HTMLInputElement).value).toBe('0')
    })

    it('choosing Rail-optimized or Fat-tree clears dragonfly', () => {
      useHPCInputStore.getState().setInput({ compute: { ...compute(), dragonfly: {} } })
      render(<HPCInputAccordion />)
      pick('hpc-c-arch', 'Rail-optimized')
      expect(compute().dragonfly).toBeUndefined()
      expect(compute().rail).toBeDefined()
    })

    it('Leafs per group stores the value and 0 stores undefined', () => {
      useHPCInputStore.getState().setInput({ compute: { ...compute(), dragonfly: {} } })
      render(<HPCInputAccordion />)
      fireEvent.change(screen.getByLabelText('Leafs per group'), { target: { value: '18' } })
      expect(compute().dragonfly).toEqual({ leafsPerGroup: 18 })
      fireEvent.change(screen.getByLabelText('Leafs per group'), { target: { value: '0' } })
      expect(compute().dragonfly?.leafsPerGroup).toBeUndefined()
    })

    it('Leafs per group clamps to 63 and Spines per group to 32 on QM9700 at 400G', () => {
      useHPCInputStore.getState().setInput({ compute: { ...compute(), dragonfly: {} } })
      render(<HPCInputAccordion />)
      fireEvent.change(screen.getByLabelText('Leafs per group'), { target: { value: '99' } })
      expect(compute().dragonfly?.leafsPerGroup).toBe(63)
      fireEvent.change(screen.getByLabelText('Spines per group'), { target: { value: '99' } })
      expect(compute().dragonfly?.spinesPerGroup).toBe(32)
    })

    it('is offered only on InfiniBand', () => {
      const { unmount } = render(<HPCInputAccordion />)
      open('hpc-c-arch')
      expect(screen.getByRole('option', { name: 'Dragonfly+' })).toBeTruthy()
      unmount()
      useHPCInputStore.getState().setInput({ compute: normalizeFabric({ ...compute(), tech: 'ethernet' }) })
      render(<HPCInputAccordion />)
      open('hpc-c-arch')
      expect(screen.queryByRole('option', { name: 'Dragonfly+' })).toBeNull()
    })

    it('switching the tech to Ethernet clears dragonfly', () => {
      useHPCInputStore.getState().setInput({ compute: { ...compute(), dragonfly: { leafsPerGroup: 18 } } })
      render(<HPCInputAccordion />)
      pick('hpc-c-tech', 'Ethernet')
      expect(compute().tech).toBe('ethernet')
      expect(compute().dragonfly).toBeUndefined()
    })
  })
})
