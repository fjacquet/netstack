# HPC Dragonfly+ Compute Fabric — Design

**Date:** 2026-11-29
**Status:** Implemented 2026-11-29
**Milestone:** third architecture project, part 2 of 2 (after the rail core tier, PR #33).
**Builds on:** ADR-0027, ADR-0029, ADR-0030/0031. Branch `feat/hpc-dragonfly`, stacked on `feat/hpc-rail-core`.

## Context
Projects 1 (multi-plane, PR #31), 2 (rail-optimized, PR #32) and the rail core tier (PR #33) are done. Dragonfly+ is the last architecture in the user's roadmap.

**Why (user):** very large MPI HPC clusters on InfiniBand, with several thousand nodes, where a 3-level fat-tree costs too much in switches and optics.

Today the design is out of scope (ADR-0023 and ADR-0027 say so), and NVIDIA publishes no Dragonfly+ reference architecture. It is real InfiniBand practice, though:
- OpenSM/MLNXSM ships the `dfp` and `dfp2` routing engines;
- Leonardo (HDR) and JUPITER (NDR) both run it;
- the first deployment was Niagara.

Sources: arxiv 2408.14090v2 (Leonardo), fz-juelich.de/en/jsc/jupiter/tech, the MLNXSM release notes, and glennklockwood.com/garden/dragonfly+.

**User decisions (forms):**
- use case: large MPI HPC;
- approach: **automatic rule plus an editable group shape, with no preset**, and Leonardo as a test fixture;
- **a blocking violation** when the global links can't connect every pair of groups.

## Goals / non-goals / anti-goals
- **Goals:**
  - a compute-fabric architecture "Dragonfly+": 2-level fat-tree groups, with spines joined directly across groups by global links;
  - the BOM, cabling (with a new global tier), topology and racks all reflect it;
  - phases, planes and UFM keep working.
- **Non-goals:**
  - Ethernet (only OpenSM routes Dragonfly+);
  - the storage fabric;
  - presets for Leonardo or JUPITER;
  - routing and adaptive-routing settings;
  - mixed link speeds per switch (Leonardo runs HDR100 down and HDR up);
  - combining Dragonfly+ with rail.
- **Anti-goals:**
  - changing any fat-tree or rail result;
  - hiding that the Leonardo fixture is an approximation.

## Constraints
- **Same rules as the HPC mode:**
  - pure functional domain, with Zod as the source of types;
  - typed violations, TDD, i18n in 4 locales;
  - the new input is optional, so the store version doesn't change.
- **Reuse:**
  - `splitLeafPorts` (fat-tree.ts) for the leaf split;
  - `logicalPorts` (catalog/hpc.ts);
  - `countsAt`, `diffFabricCounts`, `sizeFabric` (hpc-sizing.ts);
  - `tierCounts` (cabling.ts);
  - multi-plane × P (ADR-0029).

## Approaches (user picked 1)
1. **Automatic rule plus editable shape (chosen).** By default each group is balanced, and leafs and spines per group can be edited (JUPITER is 15 leafs to 16 spines). The Leonardo case is a test, not a preset.
2. Rule plus Leonardo and JUPITER presets. JUPITER's sources disagree, so its preset would ship unverified.
3. Automatic rule only. JUPITER-like shapes couldn't be reproduced.

## Design

### Input
- `compute.dragonfly?: { leafsPerGroup?: int ≥ 1, spinesPerGroup?: int ≥ 1 }`, optional, with no store bump.
- The architecture select gains "Dragonfly+", which is offered only when tech = InfiniBand.
- `rail` and `dragonfly` are mutually exclusive: the schema refines on it, and the select writes one and clears the other.
- `normalizeFabric` drops `dragonfly` when the tech changes to Ethernet.
- Two NumFields, "Leafs per group" and "Spines per group", where 0 means automatic. The UI caps:
  - spines per group ≤ leaf up;
  - leafs per group ≤ spine radix − 1.

### Rule (per plane; R = spine logical ports)
- **Leaf:**
  - `down` and `up` come from `splitLeafPorts` (blocking ratio, cage-aligned);
  - `S = spinesPerGroup ?? up`;
  - links per leaf–spine pair `lps = floor(up / S)`;
  - leaf up used = `S × lps`.
- **Group:**
  - `L = leafsPerGroup ?? floor(floor(R/2) / lps)`, so the spines are balanced half down and half global;
  - spine down = `L × lps`;
  - spine global = `R − L × lps`.
- **Counts:**
  - leafs = `ceil(endpoints / down)`;
  - groups = `ceil(leafs / L)`;
  - spines = `groups × S` (spines are bought per started group);
  - aggregations = 0.
- **Global ports:**
  - per group `G = S × (R − L × lps)`;
  - max groups `= G + 1`;
  - links per group pair `= floor(G / (groups − 1))`, or 0 when there is a single group;
  - total global links `= groups × (groups − 1) / 2 × linksPerPair`.
- **Violation** `HPC_DRAGONFLY_GROUP_LIMIT { fabric, groups, maxGroups }` when groups > G + 1. It blocks, like `HPC_RAIL_POD_LIMIT`.
- **Phases:**
  - The pair links are fixed on the **target** group count, so growth never needs recabling.
  - Built groups `= ceil(builtLeafs / L)`.
  - Spines follow the existing spine policy:
    - day-one buys every target spine;
    - pro-rata buys the spines of the built groups.
  - Global links to order = pairs among built groups (after) × linksPerPair, minus the same figure before.
- **Planes, UFM, oversubscription:** unchanged (× P). The leaf ratio is `down / (S × lps)`.

### Outputs
- **Schema:**
  - `FabricBOM.dragonfly { leafsPerGroup, spinesPerGroup, linksPerLeafSpine, groups, maxGroups, globalPortsPerGroup, linksPerGroupPair }`, per plane, or null;
  - `levels` = 2.
- **Cabling:**
  - a new tier `'global'` (spine to spine) in `CABLING_TIERS`, always optics (call 8);
  - leaf-upper = `leafs × S × lps`.
- **BOM panel:**
  - badge "Dragonfly+ · G groups · L leafs × S spines · N links per group pair";
  - rows Leaf / Spine, plus the "Global" cabling row.
- **CSV/PDF:** the notes give the groups and the links per pair.
- **Topology:**
  - leafs and spines grouped per group ("Group n");
  - global edges as a full mesh between the spine group nodes;
  - aggregated above 16 groups.
- **Racks:** one network rack per group ("Group n": its leafs and spines), per plane.

### Fixtures (tests)
- **Default QM9700, 400G, 1:1, 4096 endpoints:**
  - lps = 1, L = 32, S = 32;
  - 4 groups, 128 leafs, 128 spines;
  - G = 1024, 341 links per pair, 2046 global links.
  - For comparison, the 3-level fat-tree needs 128 / 128 / 64.
- **Leonardo approximation:**
  - inputs: QM8700 at 200G, 2 endpoints per node (in place of 4 × HDR100), 4140 nodes (23 × 180), L = 18, S = 18;
  - leaf down 20, lps = 1, spine down 18, spine global 22;
  - 23 groups, 414 leafs, 414 spines;
  - G = 396, max groups 397, 18 links per pair, 4554 global links.
  - Matches the published shape: 18 + 18 switches per group, 22 global ports per spine, 23 groups.
- **Limit:** Leonardo's shape at 398 groups raises `HPC_DRAGONFLY_GROUP_LIMIT` (398 > 397).
- **Phases:** 1024 → 4096 endpoints:
  - built groups 1 then 4;
  - global links to order 0, then 2046.

### Docs
- An ADR-0023 amendment: Dragonfly+ comes into scope, InfiniBand only.
- ADR-0032, "Dragonfly+ compute fabrics".
- A reference doc section with sources and ✅/⚠️ marks.
- Userguide, CHANGELOG v7.5, CLAUDE.md.

## Calls made by the designer (check these)
1. InfiniBand only, compute only.
2. Every leftover spine port is global (Leonardo does this).
3. The default group is balanced: `L = floor(R/2)/lps` and `S = up`.
4. Pair links are fixed on the target group count, so there is no recabling.
5. Spines are bought per started group, and the existing spine policy applies.
6. There is a new cabling tier `global`.
7. Leonardo is modelled at 200G × 2 endpoints per node, and the test says so.

8. **Global medium:** global links always use optics, whatever the switch-switch medium. They run between group racks, and copper can't reach. The existing reach advisory still applies.
9. **Global cabling through phases:** the global link count is computed per phase point from the built groups (`pairs(builtGroups) × linksPerPair`). The global tier's to-order figure is after minus before. This goes in the cabling step, so `SwitchCounts` keeps its shape.
10. **Spine global ports < 1** (L × lps ≥ R): G = 0 and maxGroups = 1, so more than one group raises `HPC_DRAGONFLY_GROUP_LIMIT`. There is no extra violation. The UI cap is L ≤ floor((R − 1) / lps).
11. **Single target group:** a new advisory `HPC_DRAGONFLY_SINGLE_GROUP` suggests a fat-tree, because the global ports would sit idle. A phase with 1 group built out of a target of 4 is normal, so it gets no advisory.
12. **Global taper:** the badge shows the group's global ratio, endpoints per group ÷ G. Leonardo is 0.91 and the default is 1.0. There is no advisory, because the ratio depends only on the group shape.
13. **Levels and capacity:** `levels` = 2, and `maxEndpoints` = (G + 1) × L × down. Global ports that don't divide evenly over S spines (1 spare port in the default case) are ignored and noted in ADR-0032.
14. **The Leonardo leaf** comes out at 20 down and 18 up used, so about 1.11:1 although the input says 1:1. The test names say so.

## Left to the builder
- i18n wording and topology spacing.
- Whether the rule lives in `engine/hpc/dragonfly.ts` (likely).
- Rack labels beyond "Group n".

## Verification
- **TDD on each fixture above:** run `./node_modules/.bin/vitest run` and `./node_modules/.bin/tsc --noEmit`, then `vite build`.
- **Fat-tree and rail results:** all current tests still pass unchanged.
- **Chrome check:** at 4096 nodes with Dragonfly+, look at the BOM badge, the global cabling row, the topology group mesh and the group racks.
