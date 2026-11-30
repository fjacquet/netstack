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

/** One link speed per fabric. 1.6T is cage capacity only (no NIC or IB port runs it), so it is not a link speed. */
export const LINK_SPEEDS = [100, 200, 400, 800] as const;
export type LinkSpeedGbps = (typeof LINK_SPEEDS)[number];

/** Independent fabrics a NIC's links are split over (ADR-0029); 8 is a sizing allowance, not sourced. */
export const PLANE_COUNTS = [1, 2, 4, 8] as const;
export type PlaneCount = (typeof PLANE_COUNTS)[number];

export const LANE_SPEEDS = [25, 50, 100, 200] as const;
export type LaneGbps = (typeof LANE_SPEEDS)[number];

export const SWITCH_VENDORS = ['nvidia', 'dell'] as const;
/** Broadcom NICs are Ethernet only (ADR-0028); switches stay Dell + NVIDIA. */
export const NIC_VENDORS = ['nvidia', 'broadcom'] as const;

/** Physical cage (connector) form factor of a switch port or NIC port. */
export const CAGE_FORMS = ['OSFP', 'OSFP224', 'QSFP112', 'QSFP56', 'QSFP28', 'QSFP-DD', 'SFP28'] as const;
export type CageForm = (typeof CAGE_FORMS)[number];

export const CABLE_MEDIA = ['dac', 'active-copper', 'aoc', 'optics'] as const;
export type CableMedium = (typeof CABLE_MEDIA)[number];

/** Specification for an HPC fabric switch (a cage may be twin-port) and NIC, inferred from the schemas. */
export type HPCSwitchSpec = z.infer<typeof HPCSwitchSpecSchema>;
export type HPCNicSpec = z.infer<typeof HPCNicSpecSchema>;
/** One speed a NIC cage can run, with the links it splits into. */
export type NicMode = NonNullable<HPCNicSpec['modes'][FabricTech]>[number];
