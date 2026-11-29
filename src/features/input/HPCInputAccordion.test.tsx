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
})
