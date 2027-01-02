/** Ports taken on each switch of the top tier, from the cables that reach it. */

import type { NetworkBOM } from '../schemas/bom';
import type { ThreeTierBOM } from '../schemas/three-tier-bom';

export const spinePortsUsed = (bom: NetworkBOM): number =>
  bom.spineSwitches > 0 ? Math.ceil((bom.leafSpineCables + bom.borderLeafCables) / bom.spineSwitches) : 0;

export const corePortsUsed = (bom: ThreeTierBOM): number =>
  bom.coreSwitches > 0 ? Math.ceil((bom.aggrCoreCables + bom.borderLeafCables) / bom.coreSwitches) : 0;
