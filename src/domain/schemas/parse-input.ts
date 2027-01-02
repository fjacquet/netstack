/**
 * Inputs from outside the engine: typed numbers, stored state and saved profiles.
 * clamp…: every number brought into its schema's range.
 * parse…: a saved profile completed from the defaults, or null when a field does not fit.
 * recover…: stored state; only the fields that do not fit fall back to their default.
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

const numberField = (schema: z.ZodType | undefined): boolean =>
  (schema instanceof z.ZodDefault ? schema.unwrap() : schema) instanceof z.ZodNumber;

/** Older forms could store an emptied number as ''; numbers stored as text are read as numbers. */
function readNumber(value: unknown, fallback: unknown): unknown {
  const n = value === '' || value === null ? Number.NaN : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Defaults under the saved fields, with readable numbers in range. */
function complete<T extends { racks: unknown }>(shape: Record<string, z.ZodType>, defaults: T, saved: object): T {
  const fields = Object.entries({ ...defaults, ...saved }).map(([k, v]) =>
    [k, numberField(shape[k]) ? readNumber(v, defaults[k as keyof T]) : v]);
  const input = Object.fromEntries(fields) as T;
  const racks = Array.isArray(input.racks)
    ? input.racks.map((r: unknown) => (r && typeof r === 'object' && 'serverCount' in r ? { ...r, serverCount: readNumber(r.serverCount, 0) } : r))
    : input.racks;
  return clampInput(shape, { ...input, racks });
}

function readers<T extends { racks: unknown }>(schema: z.ZodType<T> & { shape: Record<string, z.ZodType> }, defaults: T) {
  const parse = (saved: unknown): T | null => {
    if (!saved || typeof saved !== 'object') return null;
    const result = schema.safeParse(complete(schema.shape, defaults, saved));
    return result.success ? result.data : null;
  };
  const recover = (saved: unknown): T => {
    if (!saved || typeof saved !== 'object') return defaults;
    const input = complete(schema.shape, defaults, saved);
    const fitting = Object.entries(input).filter(([k, v]) => schema.shape[k]?.safeParse(v).success);
    return schema.parse({ ...defaults, ...Object.fromEntries(fitting) });
  };
  return { parse, recover };
}

const eth = readers<SizingInput>(SizingInputSchema, DEFAULT_ETH_INPUT);
const fc = readers<FCSizingInput>(FCSizingInputSchema, DEFAULT_FC_INPUT);
const converged = readers<ConvergedSizingInput>(ConvergedSizingInputSchema, DEFAULT_CONVERGED_INPUT);

export const parseEthInput = eth.parse;
export const parseFCInput = fc.parse;
export const parseConvergedInput = converged.parse;
export const recoverEthInput = eth.recover;
export const recoverFCInput = fc.recover;
export const recoverConvergedInput = converged.recover;
