# HPC Rail-Optimized Core Tier (3 levels) — Design

**Date:** 2026-11-29
**Status:** Draft, builder-checked, awaiting approval
**Milestone:** third architecture project, part 1 of 2. The core tier comes first, then Dragonfly+, which gets its own design.
**Builds on:** ADR-0027 (fat-tree), ADR-0029 (multi-plane), ADR-0030 (rail-optimized). Branch `feat/hpc-rail-core`, stacked on `feat/hpc-rail-optimized` (PR #32).
**Research:** `docs/reference/rail-optimized-reference-architectures.md` §9 (GB200 and H100 beyond 4 SU).

## 1. Intent

Rail-optimized fabrics currently stop at 2 levels. When the rail leafs per plane exceed the spine radix, `HPC_RAIL_LEAF_LIMIT` blocks the quote. Two kinds of large AI cluster sit above that limit, and NVIDIA quotes both with a third tier:

- **DGX H100 beyond 8 SU.** The H100 RA Table 3 gives a core tier from 16 SU to 64 SU.
- **DGX GB200 at any size.** Each spine-leaf group (SLG) is the 8 rack leafs of one rail plus 6 spines, and every SU connects to 6 core groups.

This project adds that core tier, so NetStack can quote these designs as NVIDIA publishes them. It also applies one leaf-uplink rule to every rail design. The user chose this.

## 2. Goals, non-goals, anti-goals

**Goals**
- Rail-optimized fabrics grow to 3 levels: leaf, spine (the BOM "aggregation" tier) and core (the BOM "spine" tier).
- One rule reproduces both published tables:

  | Design | SU counts | Leaf / spine / core |
  |---|---|---|
  | DGX H100 | 16 / 32 / 64 SU | 128/128/64 · 256/256/128 · 512/512/256 |
  | DGX GB200 | 2 / 4 / 8 / 16 SU | leaf 64/128/256/512 · spine 48/96/192/384 · core 18/36/72/144 |

- **Leaf uplinks = downlinks used.** Every rail design, 2 or 3 levels, sends up exactly the links a full leaf group puts down (decided by the user).
- New preset: DGX GB200 SuperPOD.
- BOM, cabling, topology and racks show the third tier.

**Non-goals**
- Dragonfly+. It is part 2, with its own design.
- A core tier for plain fat-tree fabrics. Their 3-level engine (ADR-0027) is unchanged.
- Rail on storage.

**Anti-goals**
- Changing any non-rail result.
- Hiding the fixture changes this rule causes in PR #32's NVL72 tests (below). They are recorded, not silently adjusted.

## 3. Constraints

- Same layering and rules as the HPC mode: pure functional domain, Zod as the source of types, typed violations, TDD, i18n in 4 locales.
- New input fields are optional, and no store version bump is needed.
- The core switch uses the fabric's spine model, as the aggregation tier already does in 3-level fat-trees.

## 4. Approaches considered

1. **Unified rule plus presets (chosen by the user).** Each design has a pod size: H100 uses `floor(spineRadix/2)` = 32 leafs, and GB200 uses an 8-leaf SLG. Leaf uplinks follow the downlinks used, and the core is sized per spine group. This reproduces both RA tables.
2. H100 style only: the rail leafs feed the existing 3-level fat-tree engine. It is exact for H100, but has no GB200.
3. Skip the core tier and go straight to Dragonfly+.

## 5. Design (decided with the user)

### 5.1 Leaf uplinks = downlinks used (all rail designs)

- `usedDown`, the links a full leaf group puts on one leaf:
  - when `m = 1` (a leaf serves k whole SUs): `min(down, k × suNodes)`;
  - when `m > 1`: `ceil(suNodes / m)`.
- `leafUp = ceil(usedDown / blockingRatio)`. At the default ratio of 1 the leafs are non-blocking, and every preset forces 1. This replaces the cage split's `up` for rail designs.
- The BOM `down`/`up` are `usedDown`/`leafUp`, and `oversubscriptionRatio` = `usedDown / leafUp`.
- `usedDown` is fixed by the design, not by how full the SU is, so partial SUs don't change spine counts.
- **Fixture effect** (recorded in an ADR-0030 amendment):

  | Preset | SUs | Spines before | Spines with this rule | RA |
  |---|---|---|---|---|
  | DGX H100 | all | unchanged | unchanged (`usedDown` = down = 32) | — |
  | DGX GB300 | all | unchanged | unchanged (`usedDown` = 72) | — |
  | NVL72 GB300 | 2 | 4 | 4 | 4 |
  | NVL72 GB300 | 4 | 8 | 6 | 8 (new gap) |
  | NVL72 GB300 | 8 | 16 | 12 | 12 (gap closed) |

  For NVL72, `usedDown` = 36 (2 SUs × 18) on a 128-port leaf.

### 5.2 When 3 levels

- `rail.podLeafs` is an optional int ≥ 1.
  - **When set**, the design is always 3 levels, with pods of `podLeafs` leafs of the same rail. This is GB200's SLG.
  - **When absent**, the design is 2 levels while the target leafs per plane ≤ `spineRadix`. Above that it becomes 3 levels, with `podLeafs = floor(spineRadix / 2)`. This is H100 beyond 8 SU.
- `HPC_RAIL_LEAF_LIMIT` is replaced by a 3-level capacity check. The new blocking violation is `HPC_RAIL_POD_LIMIT { fabric, pods, maxPods }`, raised when pods per plane > `spineRadix`.

### 5.3 3-level counts (per plane, then × planes as in ADR-0029)

- **Pods:**
  - When `podLeafs` is set (preset, GB200 SLG), pods follow the rails: `pods = railsPerPlane × ceil(leafsPerRail / podLeafs)`.
  - When it is absent (automatic, H100 beyond 8 SU), pods mix the rails, as in the RA: `pods = ceil(leafs / podLeafs)`.
- `spinesPerPod = upperTierCount(podLeafs, leafUp, floor(spineRadix / 2))`. This is the divisor rule, with the spine's down ports = half its radix.
- `spineUp = podLeafs × leafUp / spinesPerPod`. Spines are 1:1, so `spineUp` equals the spine downlinks used.
- **Core groups** = `spinesPerPod`. Spine *i* of every pod goes to core group *i*.
- **Core per group** = `ceil(pods × spineUp / spineRadix)`. It is not rounded to a divisor of `spineUp`, so the wiring fan-out can be uneven (for example, 11 pods). Cable counts come from links, so the BOM is unaffected.
- **Core total** = `spinesPerPod × corePerGroup`.

Check against the RAs:

| Design | Inputs | Spines per pod | spineUp | Core per group | Core total | Result |
|---|---|---|---|---|---|---|
| H100, 16 SU | 128 leafs, 4 pods, leafUp 32 | 32 | 32 | ceil(4×32/64) = 2 | 64 | ✓ (32 SU: 128 ✓, 64 SU: 256 ✓) |
| GB200, 2 SU | 64 leafs, 8 pods, leafUp 18 | upperTierCount(8, 18, 32) = 6 | 24 | ceil(8×24/64) = 3 | 18 | ✓ (4/8/16 SU: 36/72/144 ✓) |

**Phases**
- pods built = `ceil(built leafs / podLeafs)`, and spines = pods built × `spinesPerPod`.
- Core: day-one buys the target core. Pro-rata buys `spinesPerPod × ceil(builtPods × spineUp / spineRadix)` and raises the existing `HPC_RECABLING_REQUIRED`.
- `HPC_SPINE_ROUNDING` compares the core before and after rounding, the same way it compares spines today.
- In `SwitchCounts` and `FabricBOM`, the RA spines are `aggregations` and the cores are `spines`, matching the existing 3-level fat-tree meaning. No new count field is added.

### 5.4 GB200 preset

| Field | Value |
|---|---|
| tech | infiniband |
| NIC | CX7-OSFP |
| nicsPerNode | 4 |
| linkSpeedGbps | 400 |
| leaf = spine | QM9700 |
| planes | 1 |
| blockingRatio | 1 |
| nodeLeafMedium | optics |
| rail | `{ suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 }` |

- The preset's "SU" is one NVL72 rack (18 trays), because GB200 places one leaf per rail per rack. The RA's SU of 8 racks is one pod per rail.
- The preset label and the userguide say so, and the BOM badge shows racks and pods.
- The QM9700 model is ⚠️ probable: the GB200 network-fabrics page doesn't name the switch, and the components page does.

### 5.5 Outputs

- **BOM:**
  - 3-level rail shows leaf, spine and core rows, using the existing aggregation/spine tier keys, relabelled "Spine" and "Core" when `rail` is set.
  - The badge adds `· P pods · G core groups` when the design is 3 levels.
  - Cabling tiers: node-leaf, leaf-upper and aggregation-spine, as today.
- **Topology:** three rows (leaf, spine, core). Leaf SU labels are as today; spines are labelled `Pod n · S i` and cores `Group i`. Above 16 per tier, nodes are aggregated.
- **Racks:**
  - rail leafs stay per SU group;
  - each pod's spines go in their own network rack ("Pod n");
  - the cores go in core racks.
- **CSV/PDF:** the notes add pods and core groups.

### 5.6 Docs

- ADR-0030 amendment (leaf uplink rule and the NVL72 fixture change).
- ADR-0031, "Rail-optimized core tier".
- Userguide, CHANGELOG (v7.4) and CLAUDE.md.

## 6. Calls made by the designer (check these)

1. `usedDown` follows the design (full group), not the real fill.
2. The 3-level threshold without a preset is "target leafs per plane > spineRadix", with pods of `floor(spineRadix/2)`.
3. A spine sends half its radix down (`floor(spineRadix/2)`) when sizing spines per pod.
4. Core groups = spines per pod, and core per group is computed with ceil, without divisor rounding.
5. The GB200 preset models one rack per "SU". The RA's SU appears as a pod.
6. `HPC_RAIL_LEAF_LIMIT` is replaced by `HPC_RAIL_POD_LIMIT`.
7. Preset pods follow the rails (GB200 SLG). Automatic pods mix the rails (H100).
8. `blockingRatio` still applies to rail leafs (`leafUp = ceil(usedDown / ratio)`), and presets force 1.
9. The RA spines map to `aggregations` and the cores to `spines`, with no new count field.
10. The core count is not rounded to a divisor, so wiring can be uneven. This is accepted and noted.

## 7. Left to the builder

- i18n wording.
- Topology spacing.
- Rack labels beyond those named.
- Whether the pod and core grouping lives in `rail.ts` or a sibling module.
- Test fixtures beyond the RA tables above.
