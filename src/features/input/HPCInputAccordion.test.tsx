import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n'
import { HPCInputAccordion } from './HPCInputAccordion'
import { useHPCInputStore } from '@/store/hpcInputStore'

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
})
