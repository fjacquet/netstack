/**
 * Domain types for the HPC / AI cluster hardware catalog (InfiniBand + Ethernet fabrics).
 *
 * Unions are exported as `as const` tuples so Zod schemas can feed them to `z.enum`
 * and the types stay derived from a single source.
 */

import type { z } from 'zod';
import type { HPCNicSpecSchema, HPCSwitchSpecSchema } from '../schemas/catalog';

export const FABRIC_TECHS = ['infiniband', 'ethernet'] as const;
export type FabricTech = (typeof FABRIC_TECHS)[number];

export const LINK_SPEEDS = [400, 800] as const;
export type LinkSpeedGbps = (typeof LINK_SPEEDS)[number];

export const LANE_SPEEDS = [50, 100, 200] as const;
export type LaneGbps = (typeof LANE_SPEEDS)[number];

export const CABLE_MEDIA = ['dac', 'active-copper', 'aoc', 'optics'] as const;
export type CableMedium = (typeof CABLE_MEDIA)[number];

/** Specification for an HPC fabric switch (a cage may be twin-port) and NIC, inferred from the schemas. */
export type HPCSwitchSpec = z.infer<typeof HPCSwitchSpecSchema>;
export type HPCNicSpec = z.infer<typeof HPCNicSpecSchema>;
