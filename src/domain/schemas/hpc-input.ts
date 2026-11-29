/**
 * Zod schema for HPC cluster sizing input.
 * This schema is the single source of truth for the HPCSizingInput TypeScript type.
 * Use z.infer<typeof HPCSizingInputSchema> -- never declare the type separately.
 *
 * Enums are built from the catalog/engine tuples so models, media and policies cannot drift.
 * Frontend (Ethernet) and rack fields reuse SizingInputSchema entries.
 */

import { z } from 'zod';
import { CABLE_MEDIA, FABRIC_TECHS, LINK_SPEEDS, PLANE_COUNTS } from '../catalog/hpc-types';
import { HPC_NIC_MODEL_IDS, HPC_SWITCH_MODEL_IDS } from '../catalog/hpc';
import { SPINE_POLICIES } from '../engine/hpc/phases';
import { SizingInputSchema } from './input';

export const CableMediumSchema = z.enum(CABLE_MEDIA);

/** Fabric roles; reused by the BOM schema. */
export const FABRIC_ROLES = ['compute', 'storage'] as const;
export type FabricRole = (typeof FABRIC_ROLES)[number];

export const FabricInputSchema = z.object({
  tech: z.enum(FABRIC_TECHS),
  nicModel: z.enum(HPC_NIC_MODEL_IDS),
  /** Link speed of the whole fabric (NIC, leaf and spine run the same speed) */
  linkSpeedGbps: z.literal(LINK_SPEEDS),
  /** NIC cards per node */
  nicsPerNode: z.number().int().min(1).max(16),
  /** Cages cabled per NIC card; absent = all cages */
  cabledCagesPerNic: z.number().int().min(1).optional(),
  leafModel: z.enum(HPC_SWITCH_MODEL_IDS),
  spineModel: z.enum(HPC_SWITCH_MODEL_IDS),
  /** Down:up ratio, 1 = non-blocking */
  blockingRatio: z.number().min(1).max(4).default(1),
  nodeLeafMedium: CableMediumSchema,
  switchMedium: CableMediumSchema,
  /** Force a UFM appliance even when the switch's internal SM suffices (InfiniBand) */
  forceUfm: z.boolean().default(false),
  /** Planes the NIC links are split over; absent = 1 */
  planes: z.literal(PLANE_COUNTS).optional(),
  /** Rail-optimized compute fabric; absent = fat-tree */
  rail: z
    .object({
      /** Nodes per scalable unit (SU) */
      suNodes: z.number().int().min(1),
      /** Cap on whole SUs sharing one rail leaf; absent = as many as fit */
      susPerRailLeaf: z.number().int().min(1).optional(),
      /** Leafs per pod and rail group (preset); absent = pods mix the rails */
      podLeafs: z.number().int().min(1).optional(),
    })
    .optional(),
  /** Dragonfly+ compute fabric (InfiniBand); absent = fat-tree. Excludes rail. */
  dragonfly: z
    .object({
      /** Absent = floor(floor(spine radix / 2) / links per leaf-spine pair) */
      leafsPerGroup: z.number().int().min(1).optional(),
      /** Absent = leaf uplinks */
      spinesPerGroup: z.number().int().min(1).optional(),
    })
    .optional(),
});

// Not on FabricInputSchema itself: a refined object cannot be .partial()-ed (rail presets).
const exclusiveShape = FabricInputSchema.refine((f) => !(f.rail && f.dragonfly), {
  message: 'rail and dragonfly are exclusive',
  path: ['dragonfly'],
});

const { portsPerServerFrontend, portsPerServerBackend, connectivityType, cableType, leafModel, spineModel } =
  SizingInputSchema.shape;

export const HPCSizingInputSchema = z.object({
  targetNodes: z.number().int().min(1).max(100000),
  /** Nodes to quote in this phase */
  quoteNodes: z.number().int().min(0),
  /** Nodes already deployed */
  deployedNodes: z.number().int().min(0).default(0),
  spinePolicy: z.enum(SPINE_POLICIES).default('day-one'),
  compute: exclusiveShape,
  storage: exclusiveShape.nullable(),
  /** Ethernet frontend/OOB network; ports are per node */
  frontend: z.object({
    portsPerNode: portsPerServerFrontend,
    oobPortsPerNode: portsPerServerBackend,
    connectivityType,
    cableType,
    leafModel,
    spineModel,
  }),
  nodesPerRack: z.number().int().min(1).max(500),
  rackSize: SizingInputSchema.shape.rackSize,
  nodeUHeight: SizingInputSchema.shape.serverUHeight,
  nodeLeafDistanceM: z.number().min(0).default(3),
  switchDistanceM: z.number().min(0).default(15),
});

export type FabricInput = z.infer<typeof FabricInputSchema>;
export type HPCSizingInput = z.infer<typeof HPCSizingInputSchema>;
