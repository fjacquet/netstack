/**
 * Catalog override loader — merges a JSON override file into a base hardware catalog
 * (Ethernet via mergeCatalog, any spec type via mergeValidated).
 *
 * Purpose: CAT-03 — engineers can define custom switch models via a JSON file at runtime
 * without code changes. All override entries are validated with Zod before merging.
 *
 * Design contract:
 * - Pure function: never mutates base catalog
 * - Fail-fast: throws on invalid JSON or invalid schema entries
 * - Returns a new Record<string, T> — always a fresh object
 */

import type { z } from 'zod';
import { SwitchSpecSchema } from '../schemas/catalog';
import type { SwitchSpec } from './types';

/**
 * Merges a JSON override into a base catalog, validating each entry with `schema`.
 *
 * @param base - The base catalog to extend. Never mutated.
 * @param overrideJson - Optional JSON string mapping model IDs to spec objects.
 *   - If undefined or empty string: returns a shallow copy of base.
 *   - If malformed JSON: throws a SyntaxError.
 *   - If any entry fails validation: throws a ZodError.
 * @returns A new record with base entries plus validated overrides.
 */
export function mergeValidated<T>(
  base: Record<string, T>,
  overrideJson: string | undefined,
  schema: z.ZodType<T>
): Record<string, T> {
  // If no override provided, return a shallow copy (new reference, same values)
  if (overrideJson === undefined || overrideJson === '') {
    return { ...base };
  }

  // Parse JSON — let SyntaxError propagate naturally for malformed input
  const rawOverrides = JSON.parse(overrideJson) as Record<string, unknown>;

  // Validate each entry individually — fail fast on first invalid entry
  const validatedOverrides: Record<string, T> = {};
  for (const [modelId, entry] of Object.entries(rawOverrides)) {
    validatedOverrides[modelId] = schema.parse(entry);
  }

  // Spread ensures a new object — overrides replace base entries with same key
  return { ...base, ...validatedOverrides };
}

/** Merges a JSON override into the Ethernet switch catalog (CAT-03). */
export function mergeCatalog(
  base: Record<string, SwitchSpec>,
  overrideJson?: string
): Record<string, SwitchSpec> {
  return mergeValidated(base, overrideJson, SwitchSpecSchema);
}
