/**
 * Zod schema for runtime validation of hardware catalog entries.
 * Used when merging JSON override files into the base SWITCH_CATALOG (CAT-03).
 * Throws on invalid entries — fail fast, never silently corrupt the catalog.
 */

import { z } from 'zod';
import { CAGE_FORMS, FABRIC_TECHS, LANE_SPEEDS, LINK_SPEEDS, NIC_VENDORS, SWITCH_VENDORS } from '../catalog/hpc-types';

export const SwitchSpecSchema = z.object({
  /** Switch model identifier */
  modelId: z.string().min(1),
  /** Overrides may omit both: they count as unverified with no source (ADR-0012) */
  sourceUrl: z.url().or(z.literal('')).default(''),
  verified: z.boolean().default(false),
  /** Role in the Leaf-Spine topology */
  role: z.enum(['leaf', 'spine', 'oob']),
  /** Number of server-facing (downlink) ports */
  downlinkPorts: z.number().int().min(0),
  /** Speed of each downlink port in GbE */
  downlinkSpeedGbE: z.number().int().min(0),
  /** Number of spine-facing (uplink) ports */
  uplinkPorts: z.number().int().min(0),
  /** Speed of each uplink port in GbE (optional for OOB/spine) */
  uplinkSpeedGbE: z.number().int().optional(),
  /** Additional uplink ports (e.g., QSFP28-DD ports) */
  additionalUplinkPorts: z.number().int().optional(),
  /** Maximum power consumption in Watts */
  maxPowerW: z.number().min(0),
  /** Typical/average power consumption in Watts */
  typicalPowerW: z.number().optional(),
  /** Total switching capacity in Tbps */
  switchingCapacityTbps: z.number().optional(),
  /** Valid roles in a 3-tier topology. Undefined = not usable in 3-tier mode. */
  tier: z.array(z.enum(['access', 'aggregation', 'core'])).optional(),
  /** Rack unit height (default 1U if omitted, 2U for Z9264F-ON) */
  uHeight: z.number().int().min(1).optional(),
});

/** Inferred TypeScript type — do not declare separately */
export type SwitchSpecInput = z.infer<typeof SwitchSpecSchema>;

/** HPC switch spec: schema is the single source of the HPCSwitchSpec type. */
export const HPCSwitchSpecSchema = z.object({
  modelId: z.string().min(1),
  vendor: z.enum(SWITCH_VENDORS),
  tech: z.enum(FABRIC_TECHS),
  cage: z.enum(CAGE_FORMS),
  cages: z.number().int().min(1),
  portsPerCage: z.partialRecord(z.enum(LINK_SPEEDS.map(String) as [`${(typeof LINK_SPEEDS)[number]}`]), z.number().int().min(1)),
  laneGbps: z.literal(LANE_SPEEDS),
  uHeight: z.number().int().min(1),
  internalSmMaxNodes: z.number().int().min(1).optional(),
  verified: z.boolean(),
  sourceUrl: z.string().url(),
});

/** HPC NIC spec; one cage may split into several links in Ethernet mode. */
export const HPCNicSpecSchema = z.object({
  modelId: z.string().min(1),
  vendor: z.enum(NIC_VENDORS),
  cage: z.enum(CAGE_FORMS),
  cages: z.number().int().min(1),
  /** Modes per technology, fastest first; a missing technology means the NIC cannot run it. */
  modes: z.partialRecord(
    z.enum(FABRIC_TECHS),
    z.array(z.object({ speedGbps: z.literal(LINK_SPEEDS), linksPerCage: z.number().int().min(1) })).min(1),
  ),
  verified: z.boolean(),
  sourceUrl: z.string().url(),
});
