import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n'
import { HPCInputAccordion, withTech } from './HPCInputAccordion'
import { useHPCInputStore } from '@/store/hpcInputStore'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'

describe('HPCInputAccordion', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('renders the Target nodes field', () => {
    render(<HPCInputAccordion />)
    expect(screen.getByLabelText('Target nodes')).toBeTruthy()
  })

  it('editing target nodes updates the store', () => {
    render(<HPCInputAccordion />)
    fireEvent.change(screen.getByLabelText('Target nodes'), { target: { value: '512' } })
    expect(useHPCInputStore.getState().input.targetNodes).toBe(512)
  })

  it('switching tech to ethernet moves leaf/spine to Ethernet models', () => {
    const next = withTech(DEFAULT_HPC_INPUT.compute, 'ethernet')
    expect(HPC_SWITCH_CATALOG[next.leafModel].tech).toBe('ethernet')
    expect(HPC_SWITCH_CATALOG[next.spineModel].tech).toBe('ethernet')
  })

  it('toggling storage on copies compute, off sets null', () => {
    render(<HPCInputAccordion />)
    const toggle = screen.getByLabelText('Enable storage fabric')
    fireEvent.click(toggle)
    expect(useHPCInputStore.getState().input.storage).toEqual(useHPCInputStore.getState().input.compute)
    fireEvent.click(toggle)
    expect(useHPCInputStore.getState().input.storage).toBeNull()
  })

  it('withTech keeps models of the same tech, replaces only mismatching ones', () => {
    const ib = DEFAULT_HPC_INPUT.compute
    expect(withTech(ib, ib.tech)).toEqual(ib)
    const mixed = withTech({ ...ib, tech: 'infiniband', spineModel: 'SN5600' }, 'infiniband')
    expect(mixed.leafModel).toBe(ib.leafModel)
    expect(HPC_SWITCH_CATALOG[mixed.spineModel].tech).toBe('infiniband')
    const eth = withTech({ ...ib, leafModel: 'SN5600' }, 'ethernet')
    expect(eth.leafModel).toBe('SN5600')
    expect(HPC_SWITCH_CATALOG[eth.spineModel].tech).toBe('ethernet')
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
})
