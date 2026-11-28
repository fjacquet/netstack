/**
 * Domain types for the HPC / AI cluster hardware catalog (InfiniBand + Ethernet fabrics).
 *
 * Unions are exported as `as const` tuples so Zod schemas can feed them to `z.enum`
 * and the types stay derived from a single source.
 */

export const FABRIC_TECHS = ['infiniband', 'ethernet'] as const;
export type FabricTech = (typeof FABRIC_TECHS)[number];

export const LINK_SPEEDS = [400, 800] as const;
export type LinkSpeedGbps = (typeof LINK_SPEEDS)[number];

export const LANE_SPEEDS = [50, 100, 200] as const;
export type LaneGbps = (typeof LANE_SPEEDS)[number];

export const CABLE_MEDIA = ['dac', 'active-copper', 'aoc', 'optics'] as const;
export type CableMedium = (typeof CABLE_MEDIA)[number];

/** Specification for an HPC fabric switch. A cage may be a twin-port (several logical ports). */
export interface HPCSwitchSpec {
  modelId: string;
  vendor: 'nvidia' | 'dell';
  tech: FabricTech;
  /** Physical cages (OSFP / QSFP-DD) */
  cages: number;
  /** Logical ports each cage exposes, per link speed */
  portsPerCage: Partial<Record<LinkSpeedGbps, number>>;
  laneGbps: LaneGbps;
  uHeight: number;
  /** Max nodes the internal subnet manager handles (InfiniBand managed switches only) */
  internalSmMaxNodes?: number;
  /** true only for rows marked verified in docs/reference/hpc-ai-hardware-catalog.md */
  verified: boolean;
  sourceUrl: string;
}

/** Specification for an HPC NIC; one cage may split into several links in Ethernet mode. */
export interface HPCNicSpec {
  modelId: string;
  cages: number;
  modes: Record<FabricTech, { speedGbps: LinkSpeedGbps; linksPerCage: number }>;
  verified: boolean;
  sourceUrl: string;
}
