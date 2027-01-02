/**
 * Cable catalog — source of truth for cable types and distance limits.
 *
 * Used by the sizing engine for DAC_DISTANCE_ADVISORY constraint violations.
 * DAC cables: 25G SFP28 = 3m (IEEE 802.3by), 100G QSFP28 = 5m (IEEE 802.3bj), 400G = 2m (50G lanes).
 * maxDistanceM = 3 (conservative 25G limit for backwards compat).
 */

import type { CableSpec } from './types';

export const CABLE_CATALOG = {
  /** Direct Attach Copper — short range, lowest cost, lowest latency */
  DAC: {
    type: 'DAC',
    sourceUrl: 'https://www.ieee802.org/3/by/P802_3by_Objectives.pdf',
    verified: false,
    speedGbE: [25, 100, 400],
    maxDistanceM: 3, // Conservative 25G limit for backwards compat
    maxDistanceBySpeed: { 25: 3, 100: 5, 400: 2 }, // IEEE 802.3by / 802.3bj; 400G: 50G lanes, as HPC_REACH_M
  },

  /** Active Optical Cable — medium range, moderate cost */
  AOC: {
    type: 'AOC',
    sourceUrl: 'https://www.dell.com/en-us/shop/dell-networking-cable-sfp28-to-sfp28-25gbe-active-optical-optics-included-10-meter/apd/470-acik/pc-accessories',
    verified: false,
    speedGbE: [25, 100],
    maxDistanceM: 30,
    maxDistanceBySpeed: { 25: 10, 100: 30 }, // Dell 25G AOC 10 m; 100G AOC 30 m
  },

  /** Fiber optic — long range, highest cost */
  fiber: {
    type: 'fiber',
    sourceUrl: 'https://standards.ieee.org/ieee/802.3by/6024/',
    verified: false,
    speedGbE: [25, 100],
    maxDistanceM: 10000,
  },
} as const satisfies Record<string, CableSpec>;

/** Union type of supported cable type identifiers */
export type CableTypeId = keyof typeof CABLE_CATALOG;
