/**
 * HPC cluster input store, persisted to localStorage (key 'netstack-hpc-input').
 * mergeHPCInput deep-merges nested objects over defaults so old or partial persisted
 * state (e.g. missing storage or compute.forceUfm) never yields an invalid input.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'
import { HPCSizingInputSchema, type HPCSizingInput } from '@/domain/schemas/hpc-input'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'

interface HPCInputState {
  input: HPCSizingInput
  setInput: (partial: Partial<HPCSizingInput>) => void
  resetInput: () => void
}

/** Merge persisted `{ input }` state over DEFAULT_HPC_INPUT; non-null storage is merged over the compute defaults. */
export function mergeHPCInput(persisted: unknown): HPCSizingInput {
  const saved = ((persisted as { input?: Partial<HPCSizingInput> } | undefined)?.input ?? {}) as Partial<HPCSizingInput>
  const d = DEFAULT_HPC_INPUT
  return {
    ...d,
    ...saved,
    compute: { ...d.compute, ...saved.compute },
    frontend: { ...d.frontend, ...saved.frontend },
    storage: saved.storage ? { ...d.compute, ...saved.storage } : d.storage,
  }
}

/** Loaded profile state -> a valid input merged over defaults, or null when the schema rejects it. */
export function parseHPCProfileInput(inputState: unknown): HPCSizingInput | null {
  const parsed = HPCSizingInputSchema.safeParse(mergeHPCInput({ input: inputState }))
  return parsed.success ? parsed.data : null
}

export const useHPCInputStore = create<HPCInputState>()(
  persist(
    (set) => ({
      input: DEFAULT_HPC_INPUT,
      setInput: (partial) => set((state) => ({ input: { ...state.input, ...partial } })),
      resetInput: () => set({ input: DEFAULT_HPC_INPUT }),
    }),
    {
      name: 'netstack-hpc-input',
      version: 1,
      storage: createLazyStorage<HPCInputState>(),
      // Rehydrate keeps the app usable: invalid persisted state falls back to defaults.
      merge: (persisted, current) => ({
        ...current,
        input: parseHPCProfileInput((persisted as { input?: unknown } | undefined)?.input) ?? DEFAULT_HPC_INPUT,
      }),
    }
  )
)
