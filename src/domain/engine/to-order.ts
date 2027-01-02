/**
 * Switches to order when a tier is already deployed (ADR-0019). BOMs keep the sized counts, so
 * drawings, cables and ratios describe the whole fabric; only the quantities ordered use these.
 */

import type { NetworkBOM } from '../schemas/bom';
import type { ThreeTierBOM } from '../schemas/three-tier-bom';

export const spinesToOrder = (bom: NetworkBOM): number =>
  bom.input.existingSpinesDeployed ? 0 : bom.spineSwitches;

export const coresToOrder = (bom: ThreeTierBOM): number =>
  bom.input.existingCoreDeployed ? 0 : bom.coreSwitches;
