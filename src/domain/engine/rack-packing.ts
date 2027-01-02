/**
 * Rack packing shared by the sizing engines (rack counts) and the rack drawings (rack contents),
 * so the number of racks ordered always matches the racks shown.
 */

import { SWITCH_CATALOG, type SwitchModelId } from '../catalog/hardware';
import type { SwitchSpec } from '../catalog/types';

/** Height of an Ethernet switch in rack units (catalog default: 1U). */
export const switchU = (model: SwitchModelId): number => (SWITCH_CATALOG[model] as SwitchSpec).uHeight ?? 1;

/** Fill racks in order; a device never spans two racks. */
export function packRacks<T extends { uHeight: number }>(devices: readonly T[], rackU: number): T[][] {
  const racks: T[][] = [];
  let used = 0;
  for (const d of devices) {
    const current = racks.at(-1);
    if (current && used + d.uHeight <= rackU) {
      current.push(d);
      used += d.uHeight;
    } else {
      racks.push([d]);
      used = d.uHeight;
    }
  }
  return racks;
}

/** `count` devices of one height, for packing. */
export const unitsOf = (count: number, uHeight: number): { uHeight: number }[] =>
  Array.from({ length: count }, () => ({ uHeight }));
