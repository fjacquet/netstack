/**
 * Dragonfly+ compute fabric arithmetic (ADR-0032), per plane.
 *
 * dragonflyTargetDesign(endpoints, d, p): DragonflyDesign | { groups, maxGroups } (group limit)
 * dragonflyBuilt(endpoints, target, p, policy): switches and started groups at an endpoint count
 * dragonflyGlobalLinks(groups, target): group-to-group links once `groups` are built
 *
 * A group is a 2-level leaf/spine fat-tree. Spine ports not used toward the group's leafs
 * are global ports; every pair of groups gets the same number of links.
 */

import { type FatTreeDesign, type FatTreeParams, splitLeafPorts } from './fat-tree';
import type { SpinePolicy, SwitchCounts } from './phases';

export interface DragonflyParams {
  leafsPerGroup?: number;
  spinesPerGroup?: number;
}

export interface DragonflyDesign extends FatTreeDesign {
  leafsPerGroup: number;
  spinesPerGroup: number;
  /** Links from each leaf to each spine of its group */
  linksPerLeafSpine: number;
  groups: number;
  maxGroups: number;
  globalPortsPerGroup: number;
  linksPerGroupPair: number;
}

export const isDragonflyDesign = (d: DragonflyDesign | { groups: number; maxGroups: number }): d is DragonflyDesign => 'levels' in d;

export function dragonflyTargetDesign(
  endpoints: number,
  d: DragonflyParams,
  p: FatTreeParams,
): DragonflyDesign | { groups: number; maxGroups: number } {
  const { down, up } = splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage);
  // shortcut: spines per group are capped at the leaf uplinks (a leaf needs at least one link per spine)
  const spinesPerGroup = Math.max(1, Math.min(d.spinesPerGroup ?? up, up));
  const linksPerLeafSpine = Math.max(1, Math.floor(up / spinesPerGroup));
  const leafsPerGroup = d.leafsPerGroup ?? Math.max(1, Math.floor(Math.floor(p.spineRadix / 2) / linksPerLeafSpine));
  const globalPortsPerGroup = spinesPerGroup * Math.max(0, p.spineRadix - leafsPerGroup * linksPerLeafSpine);
  // A spine whose leaf links exceed its radix cannot be built, even as a single group.
  const maxGroups = leafsPerGroup * linksPerLeafSpine > p.spineRadix ? 0 : globalPortsPerGroup + 1;
  const leafs = Math.ceil(endpoints / down);
  const groups = Math.ceil(leafs / leafsPerGroup);
  if (groups > maxGroups) return { groups, maxGroups };
  return {
    levels: 2,
    down,
    up: spinesPerGroup * linksPerLeafSpine,
    leafs,
    aggregations: 0,
    spines: groups * spinesPerGroup,
    spinesBeforeRounding: groups * spinesPerGroup,
    leafsPerPod: 0,
    maxEndpoints: maxGroups * leafsPerGroup * down,
    leafsPerGroup,
    spinesPerGroup,
    linksPerLeafSpine,
    groups,
    maxGroups,
    globalPortsPerGroup,
    linksPerGroupPair: groups > 1 ? Math.floor(globalPortsPerGroup / (groups - 1)) : 0,
  };
}

export function dragonflyBuilt(
  endpoints: number,
  target: DragonflyDesign,
  p: FatTreeParams,
  policy: SpinePolicy,
): SwitchCounts & { groups: number } {
  if (endpoints <= 0) return { leafs: 0, aggregations: 0, spines: 0, groups: 0 };
  const leafs = Math.ceil(endpoints / splitLeafPorts(p.leafRadix, p.blockingRatio, p.leafPortsPerCage).down);
  const groups = Math.ceil(leafs / target.leafsPerGroup);
  return { leafs, aggregations: 0, spines: policy === 'day-one' ? target.spines : groups * target.spinesPerGroup, groups };
}

export const dragonflyGlobalLinks = (groups: number, target: DragonflyDesign): number =>
  groups < 2 ? 0 : (groups * (groups - 1) * target.linksPerGroupPair) / 2;
