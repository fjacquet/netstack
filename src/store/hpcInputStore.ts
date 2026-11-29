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
import { HPC_NIC_CATALOG, HPC_SWITCH_CATALOG, normalizeFabric } from '@/domain/catalog/hpc'
import type { FabricInput } from '@/domain/schemas/hpc-input'

interface HPCInputState {
  input: HPCSizingInput
  setInput: (partial: Partial<HPCSizingInput>) => void
  resetInput: () => void
}

/**
 * Merge a persisted fabric over its defaults. A v1 fabric has no linkSpeedGbps: it ran the NIC's
 * single mode, so start from the NIC's fastest mode and let normalizeFabric reconcile it with the switches.
 * Unknown model ids are left for the schema to reject.
 */
function mergeFabric(base: FabricInput, saved: Partial<FabricInput> | undefined): FabricInput {
  const merged = { ...base, ...saved }
  const known = merged.nicModel in HPC_NIC_CATALOG && merged.leafModel in HPC_SWITCH_CATALOG && merged.spineModel in HPC_SWITCH_CATALOG
  if (saved?.linkSpeedGbps !== undefined || !known) return merged
  const legacy = HPC_NIC_CATALOG[merged.nicModel].modes[merged.tech]?.[0]?.speedGbps ?? base.linkSpeedGbps
  return normalizeFabric({ ...merged, linkSpeedGbps: legacy })
}

/** Merge persisted `{ input }` state over DEFAULT_HPC_INPUT; non-null storage is merged over the compute defaults. */
export function mergeHPCInput(persisted: unknown): HPCSizingInput {
  const saved = ((persisted as { input?: Partial<HPCSizingInput> } | undefined)?.input ?? {}) as Partial<HPCSizingInput>
  const d = DEFAULT_HPC_INPUT
  return {
    ...d,
    ...saved,
    compute: mergeFabric(d.compute, saved.compute),
    frontend: { ...d.frontend, ...saved.frontend },
    storage: saved.storage ? mergeFabric(d.compute, saved.storage) : d.storage,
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
      version: 2,
      // v1 -> v2 adds linkSpeedGbps; mergeHPCInput fills it through normalizeFabric.
      migrate: (persisted) => ({ input: mergeHPCInput(persisted) }) as HPCInputState,
      storage: createLazyStorage<HPCInputState>(),
      // Rehydrate keeps the app usable: invalid persisted state falls back to defaults.
      merge: (persisted, current) => ({
        ...current,
        input: parseHPCProfileInput((persisted as { input?: unknown } | undefined)?.input) ?? DEFAULT_HPC_INPUT,
      }),
    }
  )
)
