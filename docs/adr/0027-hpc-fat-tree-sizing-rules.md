# ADR-0027: HPC Fat-Tree Sizing Rules

## Status
Accepted

## Date
2026-11-28

## Context
HPC fabrics (InfiniBand or RoCE) are non-blocking fat trees sized from switch radix, not from the leaf-spine formulas of ADR-0011 (fixed 48+4 leaf, spine = ceil(leafs / 32)). ADR-0024 keeps new topologies as separate engines, and ADR-0025 requires the fabric to be designed for the target node count. A fat tree only works when every leaf has the same number of links to every spine, so the spine count cannot be a plain ceiling.

## Decision
Implemented in `src/domain/engine/hpc/fat-tree.ts`.

- **Leaf port split:** `down = floor(k·b / (b+1))`, `up = k − down`, with `k` the leaf radix and `b` the blocking ratio (1 = non-blocking). Example: 64 ports give 32/32 at 1:1 and 42/22 at 2:1.
- **Divisor rounding:** an upper-tier count is the smallest divisor of the uplinks per lower switch that is at least `ceil(lowerCount · uplinks / upperRadix)`. Every lower switch then has equal links to every upper switch. Example: 5 leafs with 32 uplinks need 3 spines, which becomes 4.
- **Minimum 2 spines, applied before rounding:** the floor of 2 (ADR-0011) goes into the minimum passed to the divisor search, never as `max(2, …)` afterwards. Example: Z9432F 400G at 2:1 has `up = 11` (prime), 21 endpoints need 2 spines, and the result is 11. When rounding inflates the count like this, the engine keeps the balanced count and raises an advisory (`spinesBeforeRounding` vs `spines`) instead of silently changing the design.
- **Level choice:** 2 levels when `endpoints ≤ spineRadix · down` (non-blocking: k²/2), otherwise 3 levels up to `spineRadix · floor(spineRadix/2) · down` (k³/4). Above that the design is `null` (capacity violation).
- **3-level planes and pods:** a pod holds `floor(spineRadix/2)` leafs, with `aggUp = spineRadix − leafsPerPod`. `pods = ceil(leafs / leafsPerPod)`, `aggregations = pods · up` (one aggregation switch per pod per plane), and `spines = up · upperTierCount(pods, aggUp, spineRadix)`.
- **Blocking at the leaf tier only:** aggregation and spine tiers are non-blocking.

Worked examples (QM9700, radix 64):
- 1024 nodes: 2 levels, 32 leafs, 16 spines.
- 4096 nodes: 3 levels, 128 leafs, 128 aggregations, 64 spines, 32 leafs per pod.
- 1024 nodes at 2:1: 25 leafs, 11 spines (22 uplinks, divisor of 22 at least 9).
- 2048 nodes stay at 2 levels, 2049 go to 3.

## Amendment: cage-aligned leaf port split

The leaf `down` count is rounded down to a multiple of the leaf's ports-per-cage at the link speed, with `up = radix − down`, so the downlink and uplink tiers never share a twin-port cage. QM9700 at 4:1 gives `down` = 50 and `up` = 14 (25 + 7 cages) instead of 51/13. Ratios 1 and 2 are unchanged on QM9700, SN5600 and Z9432F-ON (single-port cages need no rounding). The spine rounding rules above use the new `up`.

## Consequences
- Spine counts can exceed the plain ceiling when the uplink count has few divisors (prime `up`); the BOM shows an advisory.
- The 3-level construction is an idealised folded Clos; real deployments may differ (rail-optimised, dragonfly), which stays out of scope.
- Pure arithmetic with no catalog dependency, testable in isolation (ADR-0016).

## Amendment: ports-per-cage per side

Switch transceivers are counted per side: each end of a switch tier uses its own model's ports-per-cage (leaf-upper: leaf model below, spine model above; aggregation-spine: spine model on both ends). Copper cables at a switch tier number `min(lowerCages, upperCages)`: a fan-out cable joins one twin cage to two single cages, and twin-to-twin pairs one cable per cage. This assumes links pair up cage to cage; when a leaf-spine pair has a single link, one twin cable cannot land both links on one spine, so the count is a lower bound.
