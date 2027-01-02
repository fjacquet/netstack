/**
 * Inputs from outside the engine: typed numbers, stored state and saved profiles.
 * clamp…: every number brought into its schema's range. parse…: saved state completed from the
 * defaults and clamped, or null when it still does not match the schema.
 */

import { z } from 'zod';
import { type ConvergedSizingInput, ConvergedSizingInputSchema } from './converged-input';
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_FC_INPUT } from './defaults';
import { type FCSizingInput, FCSizingInputSchema } from './fc-input';
import { RackConfigSchema, type SizingInput, SizingInputSchema } from './input';

const MAX_RACKS = 200;

function clampNumber(schema: z.ZodType, value: unknown): unknown {
  const field = schema instanceof z.ZodDefault ? schema.unwrap() : schema;
  if (!(field instanceof z.ZodNumber) || typeof value !== 'number' || Number.isNaN(value)) return value;
  const whole = field.format === 'safeint' ? Math.round(value) : value;
  return Math.min(field.maxValue ?? Infinity, Math.max(field.minValue ?? -Infinity, whole));
}

const clampFields = <T extends object>(shape: Record<string, z.ZodType>, value: T): T =>
  Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape[k] ? clampNumber(shape[k], v) : v])) as T;

function clampInput<T extends { racks: unknown }>(shape: Record<string, z.ZodType>, input: T): T {
  const clamped = clampFields(shape, input);
  if (!Array.isArray(clamped.racks)) return clamped;
  const racks = clamped.racks
    .slice(0, MAX_RACKS)
    .map((r: unknown) => (r && typeof r === 'object' ? clampFields(RackConfigSchema.shape, r) : r));
  return { ...clamped, racks };
}

export const clampEthInput = (input: SizingInput): SizingInput => clampInput(SizingInputSchema.shape, input);
export const clampFCInput = (input: FCSizingInput): FCSizingInput => clampInput(FCSizingInputSchema.shape, input);
export const clampConvergedInput = (input: ConvergedSizingInput): ConvergedSizingInput =>
  clampInput(ConvergedSizingInputSchema.shape, input);

const parser =
  <T extends { racks: unknown }>(schema: z.ZodType<T>, clamp: (input: T) => T, defaults: T) =>
  (saved: unknown): T | null => {
    if (!saved || typeof saved !== 'object') return null;
    const result = schema.safeParse(clamp({ ...defaults, ...saved }));
    return result.success ? result.data : null;
  };

export const parseEthInput = parser<SizingInput>(SizingInputSchema, clampEthInput, DEFAULT_ETH_INPUT);
export const parseFCInput = parser<FCSizingInput>(FCSizingInputSchema, clampFCInput, DEFAULT_FC_INPUT);
export const parseConvergedInput = parser<ConvergedSizingInput>(ConvergedSizingInputSchema, clampConvergedInput, DEFAULT_CONVERGED_INPUT);
