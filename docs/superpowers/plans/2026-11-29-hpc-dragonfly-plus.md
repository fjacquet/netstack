# HPC Dragonfly+ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An InfiniBand compute fabric can use Dragonfly+. Each group is a 2-level fat-tree, and the spines are joined across groups by global links. The design is sized by rule, with an editable group shape, and shown in the BOM, cabling, topology and racks.

**Architecture:**
- A new pure module `src/domain/engine/hpc/dragonfly.ts` holds the group rule, the target design and the built counts.
- `sizeFabric` picks the Dragonfly+ design when `compute.dragonfly` is set and the tech is InfiniBand, in the same way it picks the rail design today.
- `cablingFor` adds a `global` tier.
- The views read `FabricBOM.dragonfly`.

**Tech Stack:** TypeScript strict, Zod v4, React 19, Zustand v5, @xyflow/react, @react-pdf/renderer, react-i18next (en/fr/de/it), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-hpc-dragonfly-plus-design.md`.

## Global Constraints

Symbols, all per plane:
- `R` = `logicalPorts(spine, speed)`;
- `down`, `up` from `splitLeafPorts(leafRadix, blockingRatio, leafPortsPerCage)`.

**Group shape**
- `S = dragonfly.spinesPerGroup ?? up`.
- `lps = floor(up / S)`, the links from each leaf to each spine of its group.
- `L = dragonfly.leafsPerGroup ?? floor(floor(R / 2) / lps)`.
- Spine down = `L × lps`; spine global = `R − L × lps`. When that is ≤ 0, `G` = 0.

**Counts (target)**
- `leafs = ceil(endpoints / down)`.
- `groups = ceil(leafs / L)`.
- `spines = groups × S`.
- `aggregations = 0`, `levels = 2`.
- `spinesBeforeRounding = spines`, so there is no rounding advisory.

**Global links**
- `G = S × max(0, R − L × lps)` per group.
- `maxGroups = G + 1`.
- `linksPerGroupPair = groups > 1 ? floor(G / (groups − 1)) : 0`.
- `globalLinks(builtGroups) = builtGroups × (builtGroups − 1) / 2 × linksPerGroupPair`.
- The design's `up` = `S × lps`, and the BOM ratio = `down / (S × lps)`.
- `maxEndpoints = (G + 1) × L × down`.

**Violations and advisories**
- `HPC_DRAGONFLY_GROUP_LIMIT { fabric, groups, maxGroups }` when `groups > maxGroups`. It is blocking, and `compute` is null.
- `HPC_DRAGONFLY_SINGLE_GROUP { fabric }` when target `groups === 1`. It suggests a fat-tree.

**Phases**
- `builtGroups = ceil(builtLeafs / L)`.
- Spines:
  - `day-one` buys the target spines;
  - `pro-rata` buys `builtGroups × S`.
- `linksPerGroupPair` is fixed on the target groups.
- The `global` cabling tier at each point = `globalLinks(builtGroups)`. Its to-order figure is the existing cabling diff (after − before).
- There is no `HPC_RECABLING_REQUIRED` for Dragonfly+. A pro-rata Dragonfly+ fabric must not raise it.

**Cabling tiers**
- `CABLING_TIERS` = `['node-leaf', 'leaf-upper', 'aggregation-spine', 'global']`.
- `leaf-upper` links = `leafs × S × lps`.
- `global`:
  - medium is always `'optics'`, whatever `switchMedium`;
  - lower and upper are both spines on the spine model;
  - lane = `spine.laneGbps`;
  - distance = `switchDistanceM`.

**Scope**
- Applies only when `fabric === 'compute'`, `f.tech === 'infiniband'` and `f.dragonfly` is set. Otherwise it is ignored, as `rail` is on storage.
- The schema refines that `rail` and `dragonfly` are not both set.
- `normalizeFabric` drops `dragonfly` when the tech is not InfiniBand.
- Multi-plane: per plane × P, as ADR-0029, UFM unchanged.

**Input:** `FabricInputSchema.dragonfly?: { leafsPerGroup?: int ≥ 1, spinesPerGroup?: int ≥ 1 }`. There is no store version bump.

**`FabricBOM.dragonfly`**, per plane, null when not Dragonfly+:
`{ leafsPerGroup, spinesPerGroup, linksPerLeafSpine, groups, maxGroups, globalPortsPerGroup, linksPerGroupPair }`.

**Unchanged results:** every fat-tree, multi-plane and rail fixture.

**Code, tooling and commits:**
- Pure TS domain, types via `z.infer`, typed violations, TDD with a red step shown, i18n parity across 4 locales, `useShallow`.
- Use the local binaries: `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/vite build`.
- Commit with `git commit -F <scratchpad file>`, never squash. Trailers verbatim:
  - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **A user switches the tech to Ethernet while Dragonfly+ is set.** The `dragonfly` input is dropped and the fabric is a fat-tree. Test in Task 3 (store/normalize) and Task 1 (engine ignores it on Ethernet).
2. **Pro-rata growth from 1 group to 4.** No recabling advisory. The global cables to order are 0, then 2046. Test in Task 1.
3. **An edited shape that leaves spines no global port** (L × lps ≥ R). With 2 or more groups this raises `HPC_DRAGONFLY_GROUP_LIMIT` with `maxGroups` 1, and it does not crash. Test in Task 1.
4. **A user picks DAC for switch-switch.** The global tier stays optics, and the leaf-upper tier stays DAC. Test in Task 1.
5. **A stored profile with both `rail` and `dragonfly`.** It is rejected by the schema refine, so the profile load reports an error and rehydrate falls back to the defaults. Test in Task 1 (schema).

---

### Task 1: Dragonfly+ engine, schema and ADRs

**Files:**
- Create `src/domain/engine/hpc/dragonfly.ts` and `dragonfly.test.ts`.
- Modify `src/domain/engine/hpc/cabling.ts` (`CABLING_TIERS` gains `'global'`).
- Modify `src/domain/engine/hpc-sizing.ts`: `sizeFabric`, `countsAt`, `cablingFor`, `laneFor`, `toBom`, `fabricAdvisories`.
- Modify `src/domain/schemas/hpc-input.ts` (`dragonfly`, refine) and `src/domain/schemas/hpc-bom.ts` (`FabricBOM.dragonfly`, the two codes).
- Modify `src/domain/catalog/hpc.ts`: `normalizeFabric` drops `dragonfly` off InfiniBand.
- Modify `src/features/sizing/hpc/hpcMessages.ts` and the i18n in 4 locales:
  - `violationDragonflyGroupLimit` and `violationTitle.HPC_DRAGONFLY_GROUP_LIMIT`;
  - `advisoryDragonflySingleGroup` and its title;
  - `hpc.bom.tier.global`.
- Modify `src/domain/engine/hpc-sizing.test.ts`.
- Docs: `docs/adr/0032-hpc-dragonfly-plus.md` (new), an amendment to `docs/adr/0023-hpc-ai-scope-dell-nvidia.md`, and a Dragonfly+ section in `docs/reference/rail-optimized-reference-architectures.md` (sources, ✅/⚠️).

**Interfaces:**
- Produces, in `dragonfly.ts`:
  - `interface DragonflyParams { leafsPerGroup?: number; spinesPerGroup?: number }`
  - `interface DragonflyDesign extends FatTreeDesign { leafsPerGroup: number; spinesPerGroup: number; linksPerLeafSpine: number; groups: number; maxGroups: number; globalPortsPerGroup: number; linksPerGroupPair: number }`
  - `dragonflyTargetDesign(endpoints: number, d: DragonflyParams, p: FatTreeParams): DragonflyDesign | { groups: number; maxGroups: number }`
  - `dragonflyBuilt(endpoints: number, target: DragonflyDesign, p: FatTreeParams, policy: SpinePolicy): SwitchCounts & { groups: number }`
  - `dragonflyGlobalLinks(groups: number, target: DragonflyDesign): number`
- `FabricBOM.dragonfly` as in Global Constraints. Task 2 relies on it.
- Copy (en):
  - `violationDragonflyGroupLimit`: `"{{fabric}}: {{groups}} Dragonfly+ groups exceed the {{maxGroups}} that the global links can connect."`, title `"Dragonfly+ group limit exceeded"`;
  - `advisoryDragonflySingleGroup`: `"{{fabric}}: the Dragonfly+ target fits in one group; its global ports stay unused. A fat-tree is cheaper."`, title `"Single Dragonfly+ group"`;
  - `tier.global` `"Global (group to group)"`.

- [ ] **Step 1: Failing tests** (`dragonfly.test.ts` and `hpc-sizing.test.ts`). Use `quoteNodes = targetNodes` and `deployedNodes 0` unless stated.
  - **Default shape:**
    - `dragonflyTargetDesign(4096, {}, {leafRadix:64, spineRadix:64, blockingRatio:1, leafPortsPerCage:2})` gives `leafsPerGroup` 32, `spinesPerGroup` 32, `linksPerLeafSpine` 1, `groups` 4, `leafs` 128, `spines` 128, `globalPortsPerGroup` 1024, `maxGroups` 1025, `linksPerGroupPair` 341;
    - `dragonflyGlobalLinks(4, design)` = 2046.
  - **Leonardo approximation (the test name says so):** `'Leonardo approximation (200G x2 per node for 4xHDR100; leaf 20 down / 18 up, ~1.11:1)'`.
    - Inputs: compute QM8700 leaf and spine, `CX6-VPI-200`, `nicsPerNode` 2, 200G, `dragonfly { leafsPerGroup: 18, spinesPerGroup: 18 }`, 4140 nodes.
    - Expected `dragonfly`: `{ leafsPerGroup: 18, spinesPerGroup: 18, linksPerLeafSpine: 1, groups: 23, maxGroups: 397, globalPortsPerGroup: 396, linksPerGroupPair: 18 }`.
    - Expected `target`: `leafs 414, spines 414, aggregations 0`, and the `global` cabling links = 4554.
  - **Limit:** the Leonardo shape at 398 × 180 = 71640 nodes gives `{ code: 'HPC_DRAGONFLY_GROUP_LIMIT', fabric: 'compute', groups: 398, maxGroups: 397 }`, and `compute` is null.
  - **Review Focus 3:** default QM9700 with `leafsPerGroup: 64` gives `maxGroups` 1. At 4096 endpoints that is 2 groups, which raises `HPC_DRAGONFLY_GROUP_LIMIT` with `maxGroups: 1`.
  - **Review Focus 2:** default QM9700 Dragonfly+, deployed 0, quote 1024, target 4096, `pro-rata`:
    - `toOrder` = `{ leafs: 32, spines: 32 }`, and the `global` tier `toOrder` links = 0;
    - with deployed 1024 and quote 3072: `toOrder.spines` 96, `global` links 2046;
    - no `HPC_RECABLING_REQUIRED`.
    - Under `day-one`, phase 1 orders all 128 spines.
  - **Review Focus 4:** with `switchMedium: 'dac'`, the `leaf-upper` medium is `dac` and the `global` medium is `optics`.
  - **Review Focus 1:** with `tech: 'ethernet'`, an ethernet leaf/spine/NIC and `dragonfly: {}`, the compute fabric equals the same input without `dragonfly`. `normalizeFabric({...ib, dragonfly: {}, tech: 'ethernet'})` has `dragonfly` undefined.
  - **Review Focus 5:** `HPCSizingInputSchema.safeParse` with both `rail` and `dragonfly` on compute fails.
  - **Single group:** 1024 endpoints gives the `HPC_DRAGONFLY_SINGLE_GROUP` advisory and `linksPerGroupPair` 0.
  - **Planes:** 2 planes with `nicsPerNode` 4 and 2048 nodes give a per-plane design equal to the 4096-endpoint case above, with BOM totals of 256 leafs and 256 spines.
  - Every existing fixture passes unchanged.

  Run `./node_modules/.bin/vitest run src/domain`. Expected: FAIL. Paste the red lines.
- [ ] **Step 2: Implement** per Global Constraints.
  - Reuse `splitLeafPorts`.
  - In `sizeFabric`, the Dragonfly+ branch sits beside the rail branch, with the limit check right after `dragonflyTargetDesign` (same pattern as `HPC_RAIL_POD_LIMIT`).
  - Store the design on `FabricCtx` as `dragonflyDesign: DragonflyDesign | null`.
  - `cablingFor` appends the `global` tier only when `dragonflyDesign` is set, using `switchTierCounts` with `medium: 'optics'`, scaled by planes.
  - `laneFor` maps `'global'` to the spine.
- [ ] **Step 3: Docs.**
  - **ADR-0032 "Dragonfly+ compute fabrics"**, in ADR-0031's layout. It covers:
    - the group rule and the default shape;
    - the global links, the max groups and the pair links fixed on the target;
    - the phases;
    - the optics-only global tier;
    - the single-group advisory;
    - the stranded ports from uneven division;
    - the Leonardo approximation;
    - InfiniBand only (OpenSM `dfp`/`dfp2`).
  - **ADR-0023 amendment**, dated 2026-11-29: Dragonfly+ is in scope for InfiniBand compute fabrics.
  - **Reference section:** Leonardo (18 + 18 per group, 22 global per spine, 23 groups ✅, from arxiv 2408.14090v2) and JUPITER (25 + 2 groups, more than 11,000 global links ✅ from fz-juelich.de; 15 + 16 per group ⚠️ from a single paper), plus the MLNXSM `dfp`/`dfp2` notes.
- [ ] **Step 4: Run** `./node_modules/.bin/vitest run` and `./node_modules/.bin/tsc --noEmit`. Expected: pass.
- [ ] **Step 5: Commit** `feat(hpc): Dragonfly+ compute fabric engine`.

### Task 2: Views — BOM, exports, topology, racks

**Files:**
- `src/features/sizing/hpc/HPCBOMPanel.tsx`
- `src/features/export/exportHPCCsv.ts`
- `src/features/export/pdf/HPCFabricPage.tsx`
- `src/features/topology/hpc/buildHPCTopologyGraph.ts`
- `src/features/rack-elevation/utils/buildHPCNetworkRackDevices.ts`
- i18n in 4 locales: `hpc.bom.dragonflyBadge`
- the tests of these files

**Interfaces:**
- Consumes: `FabricBOM.dragonfly` and the `global` cabling tier (Task 1).
- Copy (en): `dragonflyBadge` `"Dragonfly+ · {{groups}} groups · {{leafs}} leafs × {{spines}} spines · {{pair}} links per group pair · global {{ratio}}:1"`. Here `ratio` = `(leafsPerGroup × down / globalPortsPerGroup).toFixed(2)`. It is shown in place of the rail badge.

- [ ] **Step 1: Failing tests.** All use the default QM9700 Dragonfly+ BOM at 4096 endpoints.
  - **Panel:** the badge reads `Dragonfly+ · 4 groups · 32 leafs × 32 spines · 341 links per group pair · global 1.00:1`. The switch rows are Leaf and Spine, with no Aggregation row. The cabling table has the row `Global (group to group)` with 2046 links.
  - **CSV:** the leaf notes end with `, 4 groups, 341 links per group pair`, and a `global` cable line has quantity 2046.
  - **PDF:** the header contains `Dragonfly+ · 4 groups`.
  - **Topology:**
    - two rows, with leafs labelled `Group 1`…`Group 4` (32 each when aggregated) and spines `Group 1`…`Group 4`;
    - edges between every pair of spine group nodes (6 edges for 4 groups);
    - above 16 groups, the group nodes aggregate as the rail SU blocks do today.
  - **Racks:**
    - one rack per group, labelled `compute Group 1 L1` / `compute Group 1 S1`, with ids `hpc-compute-g1-l1` / `hpc-compute-g1-s1`;
    - only to-order devices are racked, numbered after the existing ones;
    - fat-tree and rail racks are unchanged.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - Put the group geometry beside the rail helpers. A `dragonflyGroup(index, perGroup)` helper in `src/domain/engine/hpc/rail-groups.ts`, or a sibling `dragonfly-groups.ts`, gives the 1-based group and slot.
  - Reuse the existing `groupedEntries` in the topology builder.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass.
- [ ] **Step 4: Commit** `feat(hpc): Dragonfly+ in BOM, exports, topology and racks`.

### Task 3: Input and documentation

**Files:**
- `src/features/input/HPCInputAccordion.tsx`:
  - The architecture select gains `{ value: 'dragonfly', label: t('hpc.archDragonfly') }`, offered only when `tech === 'infiniband'`.
  - Choosing it sets `dragonfly: {}` and clears `rail`. Choosing rail clears `dragonfly`. Fat-tree clears both.
  - When Dragonfly+ is set, two `NumField`s appear:
    - "Leafs per group", with max `floor((R − 1) / lps)`;
    - "Spines per group", with max = leaf `up`.
    - For both, 0 = automatic and maps to `undefined`.
- i18n in 4 locales: `hpc.archDragonfly`, `hpc.leafsPerGroup`, `hpc.spinesPerGroup`.
- `HPCInputAccordion.test.tsx`.
- `docs/userguide.md`: a Dragonfly+ subsection, and the Limits line gains `HPC_DRAGONFLY_GROUP_LIMIT`.
- `docs/CHANGELOG.md`: v7.5.
- `CLAUDE.md`: the status line and a Dragonfly+ formula line.
- The spec Status: set to `Implemented 2026-11-29`.

Copy (en): `archDragonfly` "Dragonfly+", `leafsPerGroup` "Leafs per group", `spinesPerGroup` "Spines per group".

- [ ] **Step 1: Failing tests.**
  - With IB compute, selecting Dragonfly+ sets `compute.dragonfly` to `{}` and `rail` to undefined, and the two fields show 0.
  - Setting "Leafs per group" to 18 stores 18, and setting it to 0 stores undefined.
  - With Ethernet tech, the Dragonfly+ option is absent.
  - Switching the tech to Ethernet clears `dragonfly` (Review Focus 1).
  - "Leafs per group" clamps to 63 on QM9700 at 400G with automatic spines (lps 1).

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement** using the existing `RailFields` select and the `NumField` pattern.
- [ ] **Step 3: Docs.**
  - Userguide:
    - when to use Dragonfly+ (very large MPI InfiniBand clusters);
    - the default shape and editing it;
    - global links and pair links;
    - phases with no recabling;
    - the single-group advisory;
    - InfiniBand only;
    - the Leonardo example.
  - CHANGELOG v7.5 and the CLAUDE.md lines.
- [ ] **Step 4: Run** vitest, tsc and `vite build`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(hpc): Dragonfly+ input and docs`.
