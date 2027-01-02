/**
 * Profile CRUD service -- pure functions backed by localStorage.
 * No React dependencies; testable in node/jsdom environment.
 *
 * CFG-01: Save/load named configuration profiles.
 * CFG-02: Persist profiles to localStorage key 'netstack-profiles'.
 * CFG-03: List all profiles sorted by date descending.
 * CFG-04: Delete profiles by id.
 *
 * Reading never fails; writing throws when the browser refuses (private browsing, quota exceeded).
 * Entries this version cannot read are never listed and never dropped.
 */

import type { Profile } from '../schemas/profile';
import { ProfileSchema } from '../schemas/profile';
import type { AppMode } from '../schemas/mode';

/** localStorage key for profile persistence */
const PROFILES_KEY = 'netstack-profiles';
const BACKUP_KEY = 'netstack-profiles-backup';

/** Parameters for creating/updating a profile */
interface SaveProfileParams {
  name: string;
  mode: AppMode;
  topology?: 'leaf-spine' | 'three-tier';
  inputState: Record<string, unknown>;
}

/**
 * Compute total server count from inputState.racks array.
 * Returns 0 if racks is not present or not an array.
 */
function computeServerCount(inputState: Record<string, unknown>): number {
  if (typeof inputState.targetNodes === 'number') return inputState.targetNodes; // HPC
  const racks = inputState.racks;
  if (!Array.isArray(racks)) return 0;
  return racks.reduce((sum: number, rack: unknown) => {
    if (rack && typeof rack === 'object' && 'serverCount' in rack) {
      const sc = (rack as { serverCount: number }).serverCount;
      return sum + (typeof sc === 'number' ? sc : 0);
    }
    return sum;
  }, 0);
}

const isProfile = (entry: unknown): entry is Profile => ProfileSchema.safeParse(entry).success;

/** Stored entries as they are, readable or not; empty when nothing usable is stored. */
function readEntries(): unknown[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Profiles this version can read; the others stay stored but are not listed. */
const readProfiles = (): Profile[] => readEntries().flatMap((e) => (isProfile(e) ? [ProfileSchema.parse(e)] : []));

/**
 * Replace the stored entries. Text that is not a list is first copied to the backup key, once.
 * Throws when the browser refuses to store (quota, private browsing).
 */
function writeEntries(entries: unknown[]): void {
  const raw = localStorage.getItem(PROFILES_KEY);
  if (raw !== null && readEntries().length === 0 && raw.trim() !== '[]' && localStorage.getItem(BACKUP_KEY) === null) {
    localStorage.setItem(BACKUP_KEY, raw);
  }
  localStorage.setItem(PROFILES_KEY, JSON.stringify(entries));
}

/** UUID v4. crypto.randomUUID only exists on https pages; getRandomValues works everywhere. */
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/**
 * List all saved profiles, sorted by date descending (newest first).
 * Returns empty array when no profiles exist or on any error.
 */
export function listProfiles(): Profile[] {
  const profiles = readProfiles();
  return profiles.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

/**
 * Save a new profile or update an existing one with the same name.
 * If a profile with the same name exists, it is replaced (same id is kept).
 *
 * @returns The saved Profile object.
 * @throws when the browser refuses to store it.
 */
export function saveProfile(params: SaveProfileParams): Profile {
  const { name, mode, topology, inputState } = params;
  const entries = readEntries();
  const existingIndex = entries.findIndex((e) => isProfile(e) && e.name === name);
  const existing = entries[existingIndex];

  const profile: Profile = {
    id: isProfile(existing) ? existing.id : newId(),
    name,
    mode,
    topology,
    date: new Date().toISOString(),
    version: 1,
    serverCount: computeServerCount(inputState),
    inputState,
  };

  writeEntries(existingIndex >= 0 ? entries.map((e, i) => (i === existingIndex ? profile : e)) : [...entries, profile]);
  return profile;
}

/**
 * Load a specific profile by id.
 *
 * @returns The matching Profile, or null if not found.
 */
export function loadProfile(id: string): Profile | null {
  const profiles = readProfiles();
  return profiles.find((p) => p.id === id) ?? null;
}

/**
 * Delete a profile by id.
 * Silently does nothing if the id is not found.
 */
export function deleteProfile(id: string): void {
  writeEntries(readEntries().filter((e) => !(isProfile(e) && e.id === id)));
}
