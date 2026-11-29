# ADR-0030: HPC Rail-Optimized Fabrics

## Status
Accepted

## Date
2026-11-29

## Context
NVIDIA reference architectures (DGX H100/B200, DGX GB300, NVL72 GB300 Spectrum-X) wire NIC n of every node in a scalable unit (SU) to the same rail leaf. The fat-tree engine (ADR-0027) has no notion of SU or rail. Research is in `docs/reference/rail-optimized-reference-architectures.md`; design in `docs/superpowers/specs/2026-11-29-hpc-rail-optimized-design.md`.

## Decision
1. **Rule plus presets.** One rail rule sizes any node count; presets (`dgx-h100`, `dgx-gb300`, `nvl72-gb300-spx`) only fill inputs. RA tables become test fixtures, not data.
2. **Started-SU leaf rule.** `startedSUs = ceil(nodes / suNodes)`, `railsPerPlane = linksPerNode / planes`. With `down` leaf ports: if `suNodes <= down`, `k = min(floor(down / suNodes), susPerRailLeaf ?? inf)` SUs share a rail leaf and `m = 1`; otherwise `k = 1`, `m = ceil(suNodes / down)`. Leafs per plane = `railsPerPlane * m * ceil(startedSUs / k)`. The cage-aligned down/up split is unchanged.
3. **`susPerRailLeaf`.** Optional cap on whole SUs sharing a rail leaf (NVL72 populates leafs for 2 racks although they could take 3).
4. **Spines by divisor rule.** Per plane `upperTierCount(leafs, up, spineRadix, 2)`; pro-rata phases use the leafs built at that point. Totals are multiplied by planes (ADR-0029).
5. **`HPC_RAIL_LEAF_LIMIT { fabric, leafs, maxLeafs }`.** Rail designs are 2-level; if leafs per plane exceed the spine radix, the fabric is not sized (blocking).
6. **`HPC_RAIL_PARTIAL_SU { fabric, nodes, suNodes, freeSlots }`.** Advisory for the quote point and the target when `nodes % suNodes != 0`, once if both coincide, never for the existing phase.
7. **Input shape.** One optional object `rail: { suNodes, susPerRailLeaf? }` on the fabric; absent means fat-tree. Honoured on compute only; storage stays fat-tree. No store version bump.
8. **Q3400-RD** added with the Q3400-RA geometry, `verified: false`: it is named only in the GB300 RA, no hardware page was found.

## RA fixture results
H100/B200 (1-4 SU): 8/4, 16/8, 24/16, 32/16 match. GB300 (2-16 SU): 16/8, 32/18, 64/36, 128/72 match. NVL72 leafs 8/16/32 match; spines 4/8 match, at 8 SU the rule gives 16 against the RA's 12 (the RA does not run every leaf port up). Kept as a documented fixture.

## Consequences
- `planes = 1` and fat-tree inputs are unchanged.
- Deferred: GB200 core tier (core groups), HGX B300 SU tables, rail on the storage fabric.
- SU and rail labels in `src/domain/engine/hpc/rail-groups.ts` are English identifiers and are not localised.
- The 8-SU NVL72 spine count is knowingly conservative (more spines than the RA).

As built: the input is a single optional `rail` object on the fabric, which replaces the spec's `architecture` field.

## Amendment 2026-11-29: leaf uplinks follow used downlinks
Decision taken knowingly by the user. Rail leafs no longer size uplinks from the cage-aligned split. With `down` from `splitLeafPorts` (still used for k and m): `usedDown = m == 1 ? min(down, k * suNodes) : ceil(suNodes / m)`, `leafUp = ceil(usedDown / blockingRatio)`. The design's `down` is `usedDown`, its `up` is `leafUp`, and the BOM oversubscription is `usedDown / leafUp`. Pro-rata spines use the same `up`.

DGX H100 and GB300 fixtures are unchanged (their SUs fill the leaf). NVL72 (18 trays, 2 SUs per leaf, 36 of 64 downlinks used) now needs fewer spines:

| NVL72 SUs | Leafs | Spines before | Spines after | RA |
|---|---|---|---|---|
| 2 | 8 | 4 | 4 | 4 |
| 4 | 16 | 8 | 6 | 8 |
| 8 | 32 | 16 | 12 | 12 |

8 SU now matches the RA; 4 SU stays a documented gap (the rule is below the RA). The consequence "8-SU NVL72 spine count is knowingly conservative" is superseded.

## Amendment 2026-11-29: core tier
Decision 5 (`HPC_RAIL_LEAF_LIMIT`, 2-level only) is superseded by ADR-0031: rail designs gain a pod and core tier and the violation becomes `HPC_RAIL_POD_LIMIT`.
