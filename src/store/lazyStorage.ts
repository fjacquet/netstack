/**
 * Lazy localStorage adapter for zustand persist: accesses window.localStorage at call time
 * rather than at module load, so it behaves in both browsers and jsdom tests.
 * JSON (de)serialization matches createJSONStorage; storage errors are swallowed.
 */
import type { PersistStorage, StorageValue } from 'zustand/middleware'

export function createLazyStorage<S>(): PersistStorage<S> {
  return {
    getItem: (name: string): StorageValue<S> | null => {
      try {
        const str = window.localStorage.getItem(name)
        return str === null ? null : (JSON.parse(str) as StorageValue<S>)
      } catch {
        return null
      }
    },
    setItem: (name: string, value: StorageValue<S>): void => {
      try {
        window.localStorage.setItem(name, JSON.stringify(value))
      } catch {
        // Ignore write errors (e.g. private browsing, storage quota)
      }
    },
    removeItem: (name: string): void => {
      try {
        window.localStorage.removeItem(name)
      } catch {
        // Ignore errors
      }
    },
  }
}
