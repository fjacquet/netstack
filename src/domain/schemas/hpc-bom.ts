/**
 * Zod schemas for HPC cluster BOM output, violations and advisories.
 * Types are inferred with z.infer<> -- never declared separately.
 *
 * Violations (red) and advisories (amber) stay separate, as in bom.ts;
 * the HPC BOM accepts both the HPC-specific and the shared Ethernet ones.
 */

import { z } from 'zod';
import { CABLING_TIERS } from '../engine/hpc/cabling';
import { FABRIC_TECHS, LINK_SPEEDS, PLANE_COUNTS } from '../catalog/hpc-types';
import { HPC_SWITCH_MODEL_IDS } from '../catalog/hpc';
import { AdvisorySchema, ConstraintViolationSchema, NetworkBOMSchema } from './bom';
import { CableMediumSchema, FABRIC_ROLES, HPCSizingInputSchema } from './hpc-input';

const FabricRoleSchema = z.enum(FABRIC_ROLES);
const count = z.number().int().min(0);

export const TierCablingSchema = z.object({
  tier: z.enum(CABLING_TIERS),
  medium: CableMediumSchema,
  links: count,
  cables: count,
  switchTransceivers: count,
  nicTransceivers: count,
});

export const FabricCountsSchema = z.object({
  leafs: count,
  aggregations: count,
  spines: count,
  ufmAppliances: count,
  cabling: z.array(TierCablingSchema),
});

export const FabricBOMSchema = z.object({
  fabric: FabricRoleSchema,
  tech: z.enum(FABRIC_TECHS),
  /** Leaf model; the aggregation tier uses the spine model */
  leafModel: z.enum(HPC_SWITCH_MODEL_IDS),
  spineModel: z.enum(HPC_SWITCH_MODEL_IDS),
  speedGbps: z.union(LINK_SPEEDS.map((s) => z.literal(s)) as [z.ZodLiteral<(typeof LINK_SPEEDS)[number]>, ...z.ZodLiteral<(typeof LINK_SPEEDS)[number]>[]]),
  /** Plane count; counts below are fabric totals, levels/down/up per plane */
  planes: z.literal(PLANE_COUNTS),
  levels: z.union([z.literal(2), z.literal(3)]),
  /** Leaf ports facing nodes / facing the upper tier */
  down: count,
  up: count,
  /** down / up */
  oversubscriptionRatio: z.number(),
  /** Rail-optimized design of the compute fabric; null for fat-tree and storage */
  rail: z.object({
    suNodes: count,
    railsPerPlane: count,
    /** SUs per leaf group (k) and leafs per rail per group (m) */
    susPerGroup: count,
    leafsPerRailPerGroup: count,
    targetSUs: count,
    /** Per plane: leafs per pod (null for 2 levels), pods, pod spines and core switches per group (0 for 2 levels) */
    podLeafs: count.nullable(),
    pods: count,
    spinesPerPod: count,
    corePerGroup: count,
  }).nullable(),
  /** Dragonfly+ design of the compute fabric, per plane; null for fat-tree, rail and storage */
  dragonfly: z.object({
    leafsPerGroup: count,
    spinesPerGroup: count,
    linksPerLeafSpine: count,
    groups: count,
    maxGroups: count,
    globalPortsPerGroup: count,
    linksPerGroupPair: count,
  }).nullable(),
  target: FabricCountsSchema,
  existing: FabricCountsSchema,
  toOrder: FabricCountsSchema,
});

export const HPCConstraintViolationSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('HPC_NODE_COUNT_EXCEEDS_TARGET'),
    targetNodes: z.number(),
    deployedNodes: z.number(),
    quoteNodes: z.number(),
  }),
  z.object({
    code: z.literal('HPC_SWITCH_TECH_MISMATCH'),
    fabric: FabricRoleSchema,
    modelId: z.string(),
    tech: z.enum(FABRIC_TECHS),
  }),
  z.object({
    code: z.literal('HPC_SPEED_UNSUPPORTED'),
    fabric: FabricRoleSchema,
    modelId: z.string(),
    speedGbps: z.number(),
  }),
  z.object({
    code: z.literal('HPC_FABRIC_CAPACITY_EXCEEDED'),
    fabric: FabricRoleSchema,
    endpoints: z.number(),
    maxEndpoints: z.number(),
  }),
  z.object({
    code: z.literal('HPC_PLANE_SPLIT_UNEVEN'),
    fabric: FabricRoleSchema,
    linksPerNode: z.number(),
    planes: z.number(),
  }),
  z.object({
    code: z.literal('HPC_RAIL_POD_LIMIT'),
    fabric: FabricRoleSchema,
    pods: z.number(),
    maxPods: z.number(),
  }),
  z.object({
    code: z.literal('HPC_DRAGONFLY_GROUP_LIMIT'),
    fabric: FabricRoleSchema,
    groups: z.number(),
    maxGroups: z.number(),
  }),
]);

export const HPCAdvisorySchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('HPC_RECABLING_REQUIRED'),
    fabric: FabricRoleSchema,
    spinesThisPhase: z.number(),
    targetSpines: z.number(),
  }),
  z.object({
    code: z.literal('HPC_REACH_EXCEEDED'),
    fabric: FabricRoleSchema,
    tier: z.enum(CABLING_TIERS),
    medium: CableMediumSchema,
    distanceM: z.number(),
    maxReachM: z.number(),
  }),
  z.object({ code: z.literal('HPC_UNVERIFIED_CATALOG'), modelId: z.string() }),
  z.object({
    code: z.literal('HPC_SPINE_ROUNDING'),
    fabric: FabricRoleSchema,
    requiredSpines: z.number(),
    roundedSpines: z.number(),
    uplinksPerLeaf: z.number(),
  }),
  z.object({
    code: z.literal('HPC_RAIL_PARTIAL_SU'),
    fabric: FabricRoleSchema,
    nodes: z.number(),
    suNodes: z.number(),
    freeSlots: z.number(),
  }),
  z.object({ code: z.literal('HPC_DRAGONFLY_SINGLE_GROUP'), fabric: FabricRoleSchema }),
]);

export const HPCBOMSchema = z.object({
  compute: FabricBOMSchema.nullable(),
  storage: FabricBOMSchema.nullable(),
  frontendBom: NetworkBOMSchema.nullable(),
  violations: z.array(z.union([HPCConstraintViolationSchema, ConstraintViolationSchema])),
  advisories: z.array(z.union([HPCAdvisorySchema, AdvisorySchema])),
  input: HPCSizingInputSchema,
});

export type TierCabling = z.infer<typeof TierCablingSchema>;
export type FabricCounts = z.infer<typeof FabricCountsSchema>;
export type FabricBOM = z.infer<typeof FabricBOMSchema>;
export type HPCConstraintViolation = z.infer<typeof HPCConstraintViolationSchema>;
export type HPCAdvisory = z.infer<typeof HPCAdvisorySchema>;
export type HPCBOM = z.infer<typeof HPCBOMSchema>;
