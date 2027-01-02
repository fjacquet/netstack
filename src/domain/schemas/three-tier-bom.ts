/**
 * Zod schemas for ThreeTierBOM output and ThreeTierConstraintViolation discriminated union.
 * These schemas are the single source of truth for all three-tier BOM-related TypeScript types.
 *
 * IMPORTANT: This file does NOT import from './bom' (Ethernet Clos domain).
 * Three-tier violations are a separate discriminated union -- never mixed with Ethernet violations.
 *
 * TENG-05: Per-boundary oversubscription (accessToAggr, aggrToCore) is REQUIRED.
 * TENG-06: Inter-tier cable counts (serverAccess, accessAggr, aggrCore) are REQUIRED.
 */

import { z } from 'zod';
import { ThreeTierSizingInputSchema } from './three-tier-input';
import { AdvisorySchema } from './bom';

/**
 * Typed discriminated union for three-tier domain constraint violations.
 * The three-tier sizing engine emits these -- the UI renders them.
 * Never use raw strings for domain errors.
 */
export const ThreeTierConstraintViolationSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('AGGREGATION_CAPACITY_EXCEEDED'),
    /** Total access-tier uplinks presented to aggregation tier */
    accessUplinks: z.number().int(),
    /** Available downlink ports on aggregation switches */
    aggrDownlinks: z.number().int(),
  }),
  z.object({
    code: z.literal('CORE_CAPACITY_EXCEEDED'),
    /** Total aggregation-tier uplinks presented to core tier */
    aggrUplinks: z.number().int(),
    /** Available downlink ports on core switches */
    coreDownlinks: z.number().int(),
  }),
  z.object({
    code: z.literal('ACCESS_PORT_SATURATION'),
    /** Server-facing downlink ports required per access switch (worst-case rack) */
    required: z.number().int(),
    /** Downlink ports available on the access switch model */
    available: z.number().int(),
  }),
  z.object({
    code: z.literal('UPLINK_PORT_SATURATION'),
    /** Active uplinks plus the 2 VLT links */
    required: z.number().int(),
    /** 100G ports on the switch model */
    available: z.number().int(),
  }),
  z.object({
    code: z.literal('OOB_PORT_SATURATION'),
    /** Number of OOB ports required */
    required: z.number().int(),
    /** Number of OOB ports available on one S3248T-ON */
    available: z.number().int(),
  }),
  z.object({
    code: z.literal('DAC_DISTANCE_ADVISORY'),
    /** Number of racks in the deployment */
    rackCount: z.number().int(),
    /** Cable type that triggered the advisory (always DAC) */
    cableType: z.literal('DAC'),
    /** Computed cable run distance in metres */
    computedDistanceM: z.number(),
    /** Speed-specific DAC distance limit in metres (25G → 3m, 100G → 5m) */
    dacLimitM: z.number(),
  }),
  z.object({
    code: z.literal('SERVER_SPEED_MISMATCH'),
    /** Leaf or access model whose server ports run at another speed */
    model: z.string(),
    selectedGbE: z.number().int(),
    actualGbE: z.number().int(),
  }),
  z.object({
    code: z.literal('AOC_DISTANCE_ADVISORY'),
    /** Longest switch-to-switch cable, slack included */
    computedDistanceM: z.number(),
    aocLimitM: z.number(),
  }),
  z.object({
    code: z.literal('RACK_CAPACITY_EXCEEDED'),
    /** 1-based rack number that overflows */
    rackNumber: z.number().int(),
    /** Total U-height of all devices in this rack */
    usedU: z.number().int(),
    /** Physical U capacity of the rack */
    totalU: z.number().int(),
  }),
]);

/** Inferred TypeScript type -- do not declare separately */
export type ThreeTierConstraintViolation = z.infer<typeof ThreeTierConstraintViolationSchema>;

/**
 * Three-Tier Bill of Materials output schema.
 * accessToAggrOversubscription and aggrToCoreOversubscription are required from day one --
 * adding them as optional later would break all consumers.
 */
export const ThreeTierBOMSchema = z.object({
  /** Number of server racks */
  racks: z.number().int().min(0),

  /** Number of network racks for aggregation/core switches + border leafs */
  networkRacks: z.number().int().min(0),

  /** Number of access-tier switches (ToR pairs per rack) */
  accessSwitches: z.number().int().min(0),

  /** Number of aggregation-tier switches */
  aggregationSwitches: z.number().int().min(0),

  /** Number of core-tier switches */
  coreSwitches: z.number().int().min(0),

  /** Number of OOB management switches */
  oobSwitches: z.number().int().min(0),

  /** Number of border leaf switches for WAN connectivity */
  borderLeafSwitches: z.number().int().min(0),

  /** Server-to-access cables: one per server per frontend port */
  serverAccessCables: z.number().int().min(0),

  /** Access-to-aggregation inter-tier cables */
  accessAggrCables: z.number().int().min(0),

  /** Aggregation-to-core inter-tier cables */
  aggrCoreCables: z.number().int().min(0),

  /** Border-leaf-to-core cables: each border leaf links once to each core, up to its uplink ports */
  borderLeafCables: z.number().int().min(0),

  /** Server-to-OOB management cables */
  serverOobCables: z.number().int().min(0),

  /** VLT interconnect cables: 1 per access switch pair */
  vltCables: z.number().int().min(0),

  /** SFP28 transceivers for 25G server-access fiber links (2 per link), 0 for DAC/AOC */
  sfp28Count: z.number().int().min(0),

  /** QSFP28 transceivers for 100G inter-tier fiber links (2 per link), 0 for DAC/AOC */
  qsfp28Count: z.number().int().min(0),

  /** QSFP56-DD transceivers for 400G inter-tier links (2 per link), NEW for Z-series */
  qsfp56ddCount: z.number().int().min(0),

  /** Access-to-aggregation oversubscription ratio (TENG-05) */
  accessToAggrOversubscription: z.number().min(0),

  /** Aggregation-to-core oversubscription ratio (TENG-05) */
  aggrToCoreOversubscription: z.number().min(0),

  /** Switch placement mode echoed from input */
  switchPositioning: z.enum(['ToR', 'MoR', 'BoR']),

  /** Recommended cable length in metres based on switch positioning */
  recommendedCableLengthM: z.number().int().min(0),

  /** Typed constraint violations produced by the three-tier sizing engine */
  violations: z.array(ThreeTierConstraintViolationSchema),

  /** Informational advisories (amber) -- non-blocking recommendations */
  advisories: z.array(AdvisorySchema).default([]),

  /** Original input that produced this BOM */
  input: ThreeTierSizingInputSchema,
  /** Cable length schedule per link type (Phase 26) */
  cableSchedule: z.object({
    serverAccessSkuM: z.number().int(),
    accessAggregationSkuM: z.number().int(),
    aggregationCoreSkuM: z.number().int(),
  }).optional(),
});

/** Inferred TypeScript type -- do not declare separately */
export type ThreeTierBOM = z.infer<typeof ThreeTierBOMSchema>;
