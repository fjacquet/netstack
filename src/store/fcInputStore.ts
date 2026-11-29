import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'
import type { FCSizingInput } from '@/domain/schemas/fc-input'

interface FCInputState {
  input: FCSizingInput
  setInput: (partial: Partial<FCSizingInput>) => void
  resetInput: () => void
}

const DEFAULT_FC_INPUT: FCSizingInput = {
  racks: [
    { serverCount: 16 },
    { serverCount: 16 },
    { serverCount: 16 },
  ],
  hbaPortsPerServer: 2,
  storageTargetPorts: 4,
  storageArrayCount: 1,
  fcSwitchModel: 'G720',
  islPortsPerSwitch: 4,
  rackSize: '42U',
  serverUHeight: '1U',
  preferredGeneration: 'any',
}

export const useFCInputStore = create<FCInputState>()(
  persist(
    (set) => ({
      input: DEFAULT_FC_INPUT,
      setInput: (partial) =>
        set((state) => ({ input: { ...state.input, ...partial } })),
      resetInput: () => set({ input: DEFAULT_FC_INPUT }),
    }),
    {
      name: 'netstack-fc-input',
      version: 1,
      storage: createLazyStorage<FCInputState>(),
      /**
       * Merge persisted state with defaults.
       * Simple merge — no legacy migration needed (new key, no prior versions).
       */
      merge: (persisted, current) => {
        const persistedState = persisted as Partial<FCInputState>
        const oldInput = persistedState?.input as Partial<FCSizingInput> | undefined
        return {
          ...current,
          input: { ...DEFAULT_FC_INPUT, ...(oldInput ?? {}) } as FCSizingInput,
        }
      },
    }
  )
)
