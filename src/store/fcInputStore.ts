import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'
import { DEFAULT_FC_INPUT } from '@/domain/schemas/defaults'
import { clampFCInput, recoverFCInput } from '@/domain/schemas/parse-input'
import type { FCSizingInput } from '@/domain/schemas/fc-input'

interface FCInputState {
  input: FCSizingInput
  setInput: (partial: Partial<FCSizingInput>) => void
  resetInput: () => void
}

export const useFCInputStore = create<FCInputState>()(
  persist(
    (set) => ({
      input: DEFAULT_FC_INPUT,
      setInput: (partial) =>
        set((state) => ({ input: clampFCInput({ ...state.input, ...partial }) })),
      resetInput: () => set({ input: DEFAULT_FC_INPUT }),
    }),
    {
      name: 'netstack-fc-input',
      version: 1,
      storage: createLazyStorage<FCInputState>(),
      // Out-of-range numbers are corrected; only a field that does not fit falls back to its default
      merge: (persisted, current) => ({
        ...current,
        input: recoverFCInput((persisted as Partial<FCInputState> | undefined)?.input),
      }),
    }
  )
)
