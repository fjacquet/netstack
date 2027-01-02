/** Rack page view, kept in this browser. 3D is off until the user turns it on. */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createLazyStorage } from './lazyStorage'

interface RackViewState {
  is3D: boolean
  setIs3D: (is3D: boolean) => void
}

export const useRackViewStore = create<RackViewState>()(
  persist((set) => ({ is3D: false, setIs3D: (is3D) => set({ is3D }) }), {
    name: 'netstack-rack-view',
    storage: createLazyStorage<RackViewState>(),
  }),
)
