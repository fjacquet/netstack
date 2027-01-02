import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'
import { DEFAULT_CONVERGED_INPUT } from '@/domain/schemas/defaults'
import { clampConvergedInput, parseConvergedInput } from '@/domain/schemas/parse-input'
import type { ConvergedSizingInput } from '@/domain/schemas/converged-input'

interface ConvergedInputState {
  input: ConvergedSizingInput
  setInput: (partial: Partial<ConvergedSizingInput>) => void
  resetInput: () => void
}

export const useConvergedInputStore = create<ConvergedInputState>()(
  persist(
    (set) => ({
      input: DEFAULT_CONVERGED_INPUT,
      setInput: (partial) =>
        set((state) => ({ input: clampConvergedInput({ ...state.input, ...partial }) })),
      resetInput: () => set({ input: DEFAULT_CONVERGED_INPUT }),
    }),
    {
      name: 'netstack-converged-input',
      version: 1,
      storage: createLazyStorage<ConvergedInputState>(),
      // Out-of-range numbers are corrected; input that still does not fit falls back to defaults
      merge: (persisted, current) => ({
        ...current,
        input: parseConvergedInput((persisted as Partial<ConvergedInputState> | undefined)?.input) ?? DEFAULT_CONVERGED_INPUT,
      }),
    }
  )
)
