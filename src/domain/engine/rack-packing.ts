/**
 * Rack packing shared by the sizing engines (rack counts) and the rack drawings (rack contents),
 * so the number of racks ordered always matches the racks shown.
 */

import { SWITCH_CATALOG, type SwitchModelId } from '../catalog/hardware';
import type { SwitchSpec } from '../catalog/types';
import type { NetworkBOM } from '../schemas/bom';
import type { ThreeTierBOM } from '../schemas/three-tier-bom';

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

type BorderInput = { borderLeafModel: NetworkBOM['input']['borderLeafModel'] };
const borderUnits = (count: number, input: BorderInput) =>
  input.borderLeafModel === 'none' ? [] : unitsOf(count, switchU(input.borderLeafModel));

/** Network-rack switches of a leaf-spine design, in packing order. */
export const closNetworkUnits = (
  b: Pick<NetworkBOM, 'spineSwitches' | 'borderLeafSwitches'> & { input: Pick<NetworkBOM['input'], 'spineModel' | 'borderLeafModel'> },
) => [...unitsOf(b.spineSwitches, switchU(b.input.spineModel)), ...borderUnits(b.borderLeafSwitches, b.input)];

/** Network-rack switches of a three-tier design, in packing order. */
export const threeTierNetworkUnits = (
  b: Pick<ThreeTierBOM, 'aggregationSwitches' | 'coreSwitches' | 'borderLeafSwitches'> & {
    input: Pick<ThreeTierBOM['input'], 'aggregationModel' | 'coreModel' | 'borderLeafModel'>;
  },
) => [
  ...unitsOf(b.aggregationSwitches, switchU(b.input.aggregationModel)),
  ...unitsOf(b.coreSwitches, switchU(b.input.coreModel)),
  ...borderUnits(b.borderLeafSwitches, b.input),
];
