/**
 * Application sizing mode: the single source of truth for the AppMode type.
 * Use z.infer<typeof AppModeSchema> -- never declare the type separately.
 */

import { z } from 'zod';

export const AppModeSchema = z.enum(['ethernet', 'fc', 'converged', 'hpc']);

export type AppMode = z.infer<typeof AppModeSchema>;
