import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'
import { clampEthInput, recoverEthInput } from '@/domain/schemas/parse-input'
import type { SizingInput } from '@/domain/schemas/input'
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults'

interface InputState {
  input: SizingInput
  setInput: (partial: Partial<SizingInput>) => void
  resetInput: () => void
}

/**
 * Default input sourced from domain-layer defaults (single source of truth).
 * See src/domain/schemas/defaults.ts for the full definition.
 */
const DEFAULT_INPUT: SizingInput = DEFAULT_ETH_INPUT

export const useInputStore = create<InputState>()(
  persist(
    (set) => ({
      input: DEFAULT_INPUT,
      setInput: (partial) =>
        set((state) => ({ input: clampEthInput({ ...state.input, ...partial }) })),
      resetInput: () => set({ input: DEFAULT_INPUT }),
    }),
    {
      name: 'netstack-input',
      version: 9,
      storage: createLazyStorage<InputState>(),
      // Without it, state from an older version never reaches `merge`, which converts it
      migrate: (persisted) => persisted as InputState,
      /**
       * Merge persisted state with defaults.
       * Handles migration from v2 (scalar totalServers/serversPerRack) to v3 (racks array),
       * v3 to v4 (adds portsPerServerFrontend, portsPerServerBackend, activeUplinksPerLeaf),
       * v4 to v5 (adds serverUHeight), v5 to v6 (adds switchPositioning),
       * v6 to v7 (adds topology, three-tier model fields),
       * v7 to v8 (adds existingSpinesDeployed, existingCoreDeployed brownfield toggles),
       * and v8 to v9 (adds rackPitchMm, racksAdjacent, patchPanelDistanceM geometry fields for v6.0 Physical Planning).
       * The { ...DEFAULT_INPUT, ...oldInput } spread fills in any missing new fields,
       * including topology (defaults to 'leaf-spine') and all three-tier fields.
       */
      merge: (persisted, current) => {
        const persistedState = persisted as Partial<InputState>;
        const oldInput = persistedState?.input as Record<string, unknown> | undefined;

        // Migrate v2 scalar format to v3 racks array
        let migratedInput: SizingInput = { ...DEFAULT_INPUT };
        if (oldInput) {
          if ('racks' in oldInput && Array.isArray(oldInput.racks)) {
            // Already v3+ format — merge normally (topology defaults via spread if missing)
            migratedInput = { ...DEFAULT_INPUT, ...oldInput } as SizingInput;
          } else if ('totalServers' in oldInput && 'serversPerRack' in oldInput) {
            // v2 format — convert to racks array
            const totalServers = oldInput.totalServers as number;
            const serversPerRack = oldInput.serversPerRack as number;
            const rackCount = Math.ceil(totalServers / serversPerRack);
            const racks = Array.from({ length: rackCount }, (_, i) => ({
              serverCount: i < rackCount - 1
                ? serversPerRack
                : totalServers - serversPerRack * (rackCount - 1),
            }));
            const { totalServers: _ts, serversPerRack: _spr, ...rest } = oldInput;
            migratedInput = { ...DEFAULT_INPUT, ...rest, racks } as SizingInput;
          }
        }

        // Clean up orphaned standalone three-tier localStorage key (v6 -> v7 migration)
        try {
          window.localStorage.removeItem('netstack-three-tier-input');
        } catch {
          // Ignore errors (SSR, private browsing)
        }

        return {
          ...current,
          // Out-of-range numbers are corrected; only a field that does not fit falls back to its default
          input: recoverEthInput(migratedInput),
        };
      },
    }
  )
)
