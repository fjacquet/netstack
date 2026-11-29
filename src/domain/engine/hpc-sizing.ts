/**
 * HPC cluster sizing engine -- composes fat-tree, phase and cabling building blocks.
 *
 * calculateHPCBOM(input: HPCSizingInput): HPCBOM
 *
 * Pure function. Each fabric (compute, optional storage) is sized on its target node
 * count, then counted at deployed / deployed+quote / target to derive "to order".
 * The Ethernet frontend/OOB network is delegated to calculateBOM().
 */

import { HPC_NIC_CATALOG, HPC_REACH_UNVERIFIED, HPC_SWITCH_CATALOG, logicalPorts } from '../catalog/hpc';
import type { HPCNicSpec, HPCSwitchSpec, LinkSpeedGbps, PlaneCount } from '../catalog/hpc-types';
import type { z } from 'zod';
import { DEFAULT_ETH_INPUT } from '../schemas/defaults';
import type { AdvisorySchema, ConstraintViolation } from '../schemas/bom';
import type {
  FabricBOM,
  FabricCounts,
  HPCAdvisory,
  HPCBOM,
  HPCConstraintViolation,
  TierCabling,
} from '../schemas/hpc-bom';
import type { FabricInput, FabricRole, HPCSizingInput } from '../schemas/hpc-input';
import type { RackConfig } from '../schemas/input';
import { type CablingTier, nodeLeafCounts, reachExceeded, switchTierCounts } from './hpc/cabling';
import { type DragonflyDesign, dragonflyBuilt, dragonflyGlobalLinks, dragonflyTargetDesign, isDragonflyDesign } from './hpc/dragonfly';
import { type FatTreeDesign, type FatTreeParams, designFatTree, threeLevelCapacity } from './hpc/fat-tree';
import { builtSwitches, diffCounts } from './hpc/phases';
import { type RailDesign, type RailParams, railBuilt, railGroups, railTargetDesign } from './hpc/rail';
import { calculateBOM } from './sizing';

type SharedAdvisory = z.infer<typeof AdvisorySchema>;
type Outcome = { bom: FabricBOM | null; violations: HPCConstraintViolation[]; advisories: HPCAdvisory[] };

/** Everything needed to count a fabric at any node count. */
interface FabricCtx {
  fabric: FabricRole;
  f: FabricInput;
  leaf: HPCSwitchSpec;
  spine: HPCSwitchSpec;
  nic: HPCNicSpec;
  speed: LinkSpeedGbps;
  params: FatTreeParams;
  target: FatTreeDesign;
  /** Same design with the rail figures; null for fat-tree */
  railDesign: RailDesign | null;
  /** Dragonfly+ figures of the target; null otherwise */
  dragonflyDesign: DragonflyDesign | null;
  linksPerNic: number;
  planes: PlaneCount;
  /** Rail-optimized design (compute only); null for fat-tree */
  rail: (RailParams & { railsPerPlane: number }) | null;
  input: HPCSizingInput;
}

type CountsWithRounding = FabricCounts & { spinesBeforeRounding: number };

const ZERO_TIER = { links: 0, cables: 0, switchTransceivers: 0, nicTransceivers: 0 };

export function chunkRacks(nodes: number, perRack: number): RackConfig[] {
  return Array.from({ length: Math.ceil(nodes / perRack) }, (_, i) => ({
    serverCount: Math.min(perRack, nodes - i * perRack),
  }));
}

const numericTier = (t: TierCabling) => ({
  links: t.links, cables: t.cables, switchTransceivers: t.switchTransceivers, nicTransceivers: t.nicTransceivers,
});

export function diffFabricCounts(after: FabricCounts, before: FabricCounts): FabricCounts {
  const sw = diffCounts(
    { leafs: after.leafs, aggregations: after.aggregations, spines: after.spines, ufmAppliances: after.ufmAppliances },
    { leafs: before.leafs, aggregations: before.aggregations, spines: before.spines, ufmAppliances: before.ufmAppliances },
  );
  const cabling = after.cabling.map((t) => {
    const prev = before.cabling.find((b) => b.tier === t.tier);
    return { ...t, ...diffCounts(numericTier(t), prev ? numericTier(prev) : ZERO_TIER) };
  });
  return { ...sw, cabling };
}

/** Endpoints of one plane; the design and UFM rule work per plane, totals multiply by planes. */
const endpointsFor = (c: FabricCtx, nodes: number): number => (nodes * c.f.nicsPerNode * c.linksPerNic) / c.planes;

/** UFM pair needed for InfiniBand beyond the internal SM capacity (or when forced). */
function ufmCount(c: FabricCtx, nodes: number): number {
  const internal = c.leaf.internalSmMaxNodes;
  const needed = c.f.forceUfm || internal === undefined || endpointsFor(c, c.input.targetNodes) > internal;
  return c.f.tech === 'infiniband' && nodes > 0 && needed ? 2 : 0;
}

function aggSpineTier(c: FabricCtx, sw: { aggregations: number; spines: number }): TierCabling[] {
  if (c.target.levels !== 3) return [];
  const aggUp = c.railDesign?.spineUp ?? c.params.spineRadix - c.target.leafsPerPod;
  return [{
    tier: 'aggregation-spine',
    medium: c.f.switchMedium,
    ...switchTierCounts({
      medium: c.f.switchMedium,
      links: sw.aggregations * aggUp,
      lower: sw.aggregations,
      upper: sw.spines,
      lowerPortsPerCage: c.spine.portsPerCage[c.speed] ?? 1,
      upperPortsPerCage: c.spine.portsPerCage[c.speed] ?? 1,
    }),
  }];
}

const scaleTier = (t: TierCabling, k: number): TierCabling => ({
  ...t, links: t.links * k, cables: t.cables * k, switchTransceivers: t.switchTransceivers * k, nicTransceivers: t.nicTransceivers * k,
});

/** `sw` is one plane's switches; tiers between switches scale by planes, node-leaf is counted on the whole fabric. */
function cablingFor(c: FabricCtx, nodes: number, sw: { leafs: number; aggregations: number; spines: number; groups?: number }): TierCabling[] {
  const leafPpc = c.leaf.portsPerCage[c.speed] ?? 1;
  const spinePpc = c.spine.portsPerCage[c.speed] ?? 1;
  const three = c.target.levels === 3;
  const nodeLeaf: TierCabling = {
    tier: 'node-leaf',
    medium: c.f.nodeLeafMedium,
    ...nodeLeafCounts({
      medium: c.f.nodeLeafMedium,
      links: endpointsFor(c, nodes) * c.planes,
      nicCages: nodes * c.f.nicsPerNode * cabledCages(c.f, c.nic),
      leafs: sw.leafs * c.planes,
      leafPortsPerCage: leafPpc,
    }),
  };
  const leafUpper: TierCabling = {
    tier: 'leaf-upper',
    medium: c.f.switchMedium,
    ...switchTierCounts({
      medium: c.f.switchMedium,
      links: sw.leafs * c.target.up,
      lower: sw.leafs,
      upper: three ? sw.aggregations : sw.spines,
      lowerPortsPerCage: leafPpc,
      // The upper tier is the aggregation in 3-level designs, which uses the spine model.
      upperPortsPerCage: spinePpc,
    }),
  };
  const global: TierCabling[] = c.dragonflyDesign
    ? [{
        tier: 'global',
        medium: 'optics',
        ...switchTierCounts({
          medium: 'optics',
          links: dragonflyGlobalLinks(sw.groups ?? 0, c.dragonflyDesign),
          lower: sw.spines,
          upper: sw.spines,
          lowerPortsPerCage: spinePpc,
          upperPortsPerCage: spinePpc,
        }),
      }]
    : [];
  return [nodeLeaf, ...[leafUpper, ...aggSpineTier(c, sw), ...global].map((t) => scaleTier(t, c.planes))];
}

function countsAt(c: FabricCtx, nodes: number): CountsWithRounding {
  const sw = c.dragonflyDesign
    ? dragonflyBuilt(endpointsFor(c, nodes), c.dragonflyDesign, c.params, c.input.spinePolicy)
    : c.rail && c.railDesign
    ? railBuilt(nodes, c.rail, c.rail.railsPerPlane, c.railDesign, c.params, c.input.spinePolicy)
    : builtSwitches(endpointsFor(c, nodes), c.target, c.params, c.input.spinePolicy);
  const k = c.planes;
  return {
    leafs: sw.leafs * k,
    aggregations: sw.aggregations * k,
    spines: sw.spines * k,
    ufmAppliances: ufmCount(c, nodes) * k,
    cabling: cablingFor(c, nodes, sw),
    spinesBeforeRounding: c.target.spinesBeforeRounding * k,
  };
}

const laneFor = (c: FabricCtx, tier: CablingTier) => (tier === 'aggregation-spine' || tier === 'global' ? c.spine : c.leaf).laneGbps;

function reachAdvisories(c: FabricCtx, target: FabricCounts): HPCAdvisory[] {
  return target.cabling.flatMap((t) => {
    const distanceM = t.tier === 'node-leaf' ? c.input.nodeLeafDistanceM : c.input.switchDistanceM;
    const maxReachM = reachExceeded(t.medium, laneFor(c, t.tier), distanceM);
    return maxReachM === null
      ? []
      : [{ code: 'HPC_REACH_EXCEEDED' as const, fabric: c.fabric, tier: t.tier, medium: t.medium, distanceM, maxReachM }];
  });
}

/** Quote point and target, once when they coincide; never the existing phase. */
function partialSUAdvisories(c: FabricCtx): HPCAdvisory[] {
  if (!c.rail) return [];
  const { suNodes } = c.rail;
  const points = [...new Set([c.input.deployedNodes + c.input.quoteNodes, c.input.targetNodes])];
  return points
    .filter((nodes) => nodes > 0 && nodes % suNodes !== 0)
    .map((nodes) => ({
      code: 'HPC_RAIL_PARTIAL_SU' as const,
      fabric: c.fabric,
      nodes,
      suNodes,
      freeSlots: suNodes * Math.ceil(nodes / suNodes) - nodes,
    }));
}

function fabricAdvisories(c: FabricCtx, existing: FabricCounts, toOrder: FabricCounts, target: CountsWithRounding): HPCAdvisory[] {
  const spinesThisPhase = toOrder.spines + existing.spines;
  const recabling: HPCAdvisory[] =
    !c.dragonflyDesign && c.input.spinePolicy === 'pro-rata' && spinesThisPhase < target.spines
      ? [{ code: 'HPC_RECABLING_REQUIRED', fabric: c.fabric, spinesThisPhase, targetSpines: target.spines }]
      : [];
  const rounding: HPCAdvisory[] =
    target.spines > target.spinesBeforeRounding
      ? [{
          code: 'HPC_SPINE_ROUNDING',
          fabric: c.fabric,
          requiredSpines: target.spinesBeforeRounding,
          roundedSpines: target.spines,
          uplinksPerLeaf: c.target.up,
        }]
      : [];
  const unverified = [c.leaf, c.spine, c.nic]
    .filter((m) => !m.verified)
    .map((m): HPCAdvisory => ({ code: 'HPC_UNVERIFIED_CATALOG', modelId: m.modelId }));
  const unverifiedReach = target.cabling.flatMap((t): HPCAdvisory[] => {
    const lane = laneFor(c, t.tier);
    return HPC_REACH_UNVERIFIED.has(`${t.medium}@${lane}`)
      ? [{ code: 'HPC_UNVERIFIED_CATALOG', modelId: `reach:${t.medium}@${lane}G` }]
      : [];
  });
  const singleGroup: HPCAdvisory[] =
    c.dragonflyDesign?.groups === 1 ? [{ code: 'HPC_DRAGONFLY_SINGLE_GROUP', fabric: c.fabric }] : [];
  return [...recabling, ...partialSUAdvisories(c), ...singleGroup, ...reachAdvisories(c, target), ...unverified, ...unverifiedReach, ...rounding];
}

function techViolation(fabric: FabricRole, f: FabricInput, leaf: HPCSwitchSpec, spine: HPCSwitchSpec): HPCConstraintViolation | null {
  const bad = [leaf, spine].find((s) => s.tech !== f.tech);
  return bad ? { code: 'HPC_SWITCH_TECH_MISMATCH', fabric, modelId: bad.modelId, tech: f.tech } : null;
}

/** The NIC is checked first so a NIC without the speed is named rather than the switch. */
function speedViolation(
  fabric: FabricRole, f: FabricInput, speed: LinkSpeedGbps, nic: HPCNicSpec, leaf: HPCSwitchSpec, spine: HPCSwitchSpec,
): HPCConstraintViolation | null {
  const nicBad = nicMode(nic, f.tech, speed) ? undefined : nic;
  const bad = nicBad ?? [leaf, spine].find((s) => logicalPorts(s, speed) === 0);
  return bad ? { code: 'HPC_SPEED_UNSUPPORTED', fabric, modelId: bad.modelId, speedGbps: speed } : null;
}

const nicMode = (nic: HPCNicSpec, tech: FabricInput['tech'], speed: LinkSpeedGbps) =>
  nic.modes[tech]?.find((mode) => mode.speedGbps === speed);

const oversubscription = (d: FatTreeDesign): number => d.down / d.up;

function toBom(c: FabricCtx, existing: FabricCounts, toOrder: FabricCounts, target: FabricCounts): FabricBOM {
  return {
    fabric: c.fabric,
    tech: c.f.tech,
    leafModel: c.f.leafModel,
    spineModel: c.f.spineModel,
    speedGbps: c.speed,
    planes: c.planes,
    levels: c.target.levels,
    down: c.target.down,
    up: c.target.up,
    oversubscriptionRatio: oversubscription(c.target),
    rail: c.rail && c.railDesign && {
      suNodes: c.rail.suNodes,
      railsPerPlane: c.rail.railsPerPlane,
      ...(({ k, m }) => ({ susPerGroup: k, leafsPerRailPerGroup: m }))(railGroups(c.rail.suNodes, c.rail.susPerRailLeaf, c.railDesign.cageDown)),
      targetSUs: Math.ceil(c.input.targetNodes / c.rail.suNodes),
      podLeafs: c.railDesign.levels === 3 ? c.railDesign.leafsPerPod : null,
      pods: c.railDesign.pods,
      spinesPerPod: c.railDesign.spinesPerPod,
      corePerGroup: c.railDesign.corePerGroup,
    },
    dragonfly: c.dragonflyDesign && (({ leafsPerGroup, spinesPerGroup, linksPerLeafSpine, groups, maxGroups, globalPortsPerGroup, linksPerGroupPair }) => ({
      leafsPerGroup, spinesPerGroup, linksPerLeafSpine, groups, maxGroups, globalPortsPerGroup, linksPerGroupPair,
    }))(c.dragonflyDesign),
    target,
    existing,
    toOrder,
  };
}

const strip = ({ leafs, aggregations, spines, ufmAppliances, cabling }: CountsWithRounding): FabricCounts => ({
  leafs, aggregations, spines, ufmAppliances, cabling,
});

/** R16: cages cabled per NIC card; a dual-port card carries one link set per cabled cage */
const cabledCages = (f: FabricInput, nic: { cages: number }): number => Math.min(f.cabledCagesPerNic ?? nic.cages, nic.cages);

export function sizeFabric(fabric: FabricRole, f: FabricInput, input: HPCSizingInput): Outcome {
  const leaf = HPC_SWITCH_CATALOG[f.leafModel];
  const spine = HPC_SWITCH_CATALOG[f.spineModel];
  const nic = HPC_NIC_CATALOG[f.nicModel];
  const speed = f.linkSpeedGbps;
  const fail = (v: HPCConstraintViolation): Outcome => ({ bom: null, violations: [v], advisories: [] });

  const early = techViolation(fabric, f, leaf, spine) ?? speedViolation(fabric, f, speed, nic, leaf, spine);
  if (early) return fail(early);
  const linksPerNic = (nicMode(nic, f.tech, speed)?.linksPerCage ?? 1) * cabledCages(f, nic);

  const planes = f.planes ?? 1;
  const linksPerNode = f.nicsPerNode * linksPerNic;
  if (linksPerNode % planes !== 0) return fail({ code: 'HPC_PLANE_SPLIT_UNEVEN', fabric, linksPerNode, planes });

  const params: FatTreeParams = {
    leafRadix: logicalPorts(leaf, speed),
    spineRadix: logicalPorts(spine, speed),
    blockingRatio: f.blockingRatio,
    leafPortsPerCage: leaf.portsPerCage[speed] ?? 1,
  };
  const endpoints = (input.targetNodes * linksPerNode) / planes;
  // Rail-optimized applies to the compute fabric only; storage ignores `rail`.
  const rail = fabric === 'compute' && f.rail ? { ...f.rail, railsPerPlane: linksPerNode / planes } : null;
  const railOrLimit = rail ? railTargetDesign(input.targetNodes, rail, rail.railsPerPlane, params) : null;
  if (railOrLimit && !('levels' in railOrLimit)) return fail({ code: 'HPC_RAIL_POD_LIMIT', fabric, ...railOrLimit });
  const railDesign = railOrLimit;
  // Dragonfly+ applies to an InfiniBand compute fabric; elsewhere it is ignored, as rail is on storage.
  const dragonfly = !rail && fabric === 'compute' && f.tech === 'infiniband' ? f.dragonfly : undefined;
  const dragonflyOrLimit = dragonfly ? dragonflyTargetDesign(endpoints, dragonfly, params) : null;
  if (dragonflyOrLimit && !isDragonflyDesign(dragonflyOrLimit)) return fail({ code: 'HPC_DRAGONFLY_GROUP_LIMIT', fabric, ...dragonflyOrLimit });
  const dragonflyDesign = dragonflyOrLimit && isDragonflyDesign(dragonflyOrLimit) ? dragonflyOrLimit : null;
  const design: FatTreeDesign | null = dragonflyDesign ?? railDesign ?? designFatTree(endpoints, params);
  if (!design) {
    return fail({ code: 'HPC_FABRIC_CAPACITY_EXCEEDED', fabric, endpoints, maxEndpoints: threeLevelCapacity(params) });
  }
  const c: FabricCtx = { fabric, f, leaf, spine, nic, speed, params, target: design, railDesign, dragonflyDesign, linksPerNic, planes, rail, input };
  const existing = countsAt(c, input.deployedNodes);
  const after = countsAt(c, input.deployedNodes + input.quoteNodes);
  const target = countsAt(c, input.targetNodes);
  const toOrder = diffFabricCounts(strip(after), strip(existing));
  return {
    bom: toBom(c, strip(existing), toOrder, strip(target)),
    violations: [],
    advisories: fabricAdvisories(c, strip(existing), toOrder, target),
  };
}

function frontendBom(input: HPCSizingInput) {
  const fe = input.frontend;
  return input.quoteNodes > 0
    ? calculateBOM({
        ...DEFAULT_ETH_INPUT,
        racks: chunkRacks(input.quoteNodes, input.nodesPerRack),
        portsPerServerFrontend: fe.portsPerNode,
        portsPerServerBackend: fe.oobPortsPerNode,
        connectivityType: fe.connectivityType,
        cableType: fe.cableType,
        leafModel: fe.leafModel,
        spineModel: fe.spineModel,
        rackSize: input.rackSize,
        serverUHeight: input.nodeUHeight,
      })
    : null;
}

/** One unverified advisory per model id across both fabrics. */
function dedupeUnverified(advisories: readonly (HPCAdvisory | SharedAdvisory)[]): (HPCAdvisory | SharedAdvisory)[] {
  return advisories.filter(
    (a, i) =>
      a.code !== 'HPC_UNVERIFIED_CATALOG' ||
      advisories.findIndex((b) => b.code === a.code && 'modelId' in b && b.modelId === a.modelId) === i,
  );
}

export function calculateHPCBOM(input: HPCSizingInput): HPCBOM {
  if (input.deployedNodes + input.quoteNodes > input.targetNodes) {
    const { targetNodes, deployedNodes, quoteNodes } = input;
    return {
      compute: null,
      storage: null,
      frontendBom: null,
      violations: [{ code: 'HPC_NODE_COUNT_EXCEEDS_TARGET', targetNodes, deployedNodes, quoteNodes }],
      advisories: [],
      input,
    };
  }
  const compute = sizeFabric('compute', input.compute, input);
  const storage = input.storage ? sizeFabric('storage', input.storage, input) : null;
  const frontend = frontendBom(input);
  const violations: (HPCConstraintViolation | ConstraintViolation)[] = [
    ...compute.violations,
    ...(storage?.violations ?? []),
    ...(frontend?.violations ?? []),
  ];
  return {
    compute: compute.bom,
    storage: storage?.bom ?? null,
    frontendBom: frontend,
    violations,
    advisories: dedupeUnverified([...compute.advisories, ...(storage?.advisories ?? []), ...(frontend?.advisories ?? [])]),
    input,
  };
}
