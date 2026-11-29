# HPC Rail Core Tier Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rail-optimized compute fabrics grow to 3 levels (leaf, spine, core) as NVIDIA's DGX H100 (≥16 SU) and DGX GB200 designs do. Leaf uplinks equal the downlinks actually used on every rail design. A GB200 preset is added.

**Architecture:**
- `rail.ts` gains the uplink rule and a 3-level design: pods, spines per pod, core groups.
- `sizeFabric` uses the rail design for both 2 and 3 levels.
- The RA "spines" map to `aggregations` and the cores to `spines`. The `aggregation-spine` cabling tier uses the rail `spineUp`.
- The views relabel the tiers when `rail` is set.

**Tech Stack:** TypeScript strict, Zod v4, React 19, Zustand v5, @xyflow/react, @react-pdf/renderer, react-i18next (en/fr/de/it), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-hpc-rail-core-tier-design.md`. Research is in `docs/reference/rail-optimized-reference-architectures.md` §9.

## Global Constraints

Symbols used below:
- `down` is from `splitLeafPorts` at the fabric's blocking ratio. It is used for k/m, unchanged.
- `k`, `m` come from `railGroups`, unchanged.
- `R` is the spine radix (logical ports at the speed).

**Leaf uplink rule (every rail design)**
- `usedDown = m === 1 ? min(down, k × suNodes) : ceil(suNodes / m)`.
- `leafUp = ceil(usedDown / blockingRatio)`.
- The design's `down` = `usedDown` and `up` = `leafUp`. The BOM shows `oversubscriptionRatio = usedDown / leafUp`.

**2 levels**
- Applies when `rail.podLeafs` is absent and target leafs per plane ≤ R.
- `spines = upperTierCount(leafs, leafUp, R, 2)`.
- `spinesBeforeRounding = max(2, ceil(leafs × leafUp / R))`.

**3 levels**
- Applies when `rail.podLeafs` is set, or when it is absent and target leafs per plane > R. In the second case, `podLeafs = floor(R / 2)`.
- **Pods:**
  - preset (`podLeafs` set): `pods = railsPerPlane × ceil(leafsPerRail / podLeafs)`, with `leafsPerRail = leafs / railsPerPlane`;
  - automatic: `pods = ceil(leafs / podLeafs)`.
- **Spines per pod:** `spinesPerPod = upperTierCount(podLeafs, leafUp, floor(R / 2))`.
- **Spine uplinks:** `spineUp = podLeafs × leafUp / spinesPerPod`.
- **Core:** `corePerGroup = ceil(pods × spineUp / R)` and `core = spinesPerPod × corePerGroup`. Core groups = `spinesPerPod`. There is no divisor rounding.
- **BOM counts:** `aggregations = pods × spinesPerPod` and `spines = core`.
- **Core before rounding:** `spinesBeforeRounding = ceil(pods × spinesPerPod × spineUp / R)`, used by the `HPC_SPINE_ROUNDING` advisory.
- **Cabling:**
  - `leaf-upper` links = `leafs × leafUp`;
  - `aggregation-spine` links = `aggregations × spineUp`, on the spine model.
- **Phases:** built pods follow the pods formula on built leafs. Built spines = built pods × `spinesPerPod`. The core is the target core when `day-one`, else `spinesPerPod × ceil(builtPods × spineUp / R)`.
- **Capacity:** `HPC_RAIL_POD_LIMIT { fabric, pods, maxPods: R }`, raised when pods per plane > R. It **replaces** `HPC_RAIL_LEAF_LIMIT`, so remove that code, its message, its title and its i18n keys.
- Everything is multiplied by planes as in ADR-0029.

**Input:** `rail.podLeafs` is an optional int ≥ 1 in `FabricInputSchema.rail`. There is no store version bump.

**`FabricBOM.rail`** gains `podLeafs: count | null`, `pods: count`, `spinesPerPod: count` and `corePerGroup: count`, for the target, per plane. The 3 new counts are 0 when there are 2 levels.

**GB200 preset** `dgx-gb200`, label "DGX GB200 SuperPOD":
- infiniband, CX7-OSFP, `nicsPerNode` 4, 400G;
- QM9700 for both leaf and spine;
- planes 1, `blockingRatio` 1, optics;
- `rail { suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 }`.

Its "SU" is one rack. The RA's SU of 8 racks is one pod per rail.

**Unchanged results:** fat-tree and multi-plane fabrics, the DGX H100 and GB300 2-level rail fixtures. NVL72 spines change as follows, which is expected and recorded in an ADR-0030 amendment:

| NVL72 SUs | Spines before | Spines after |
|---|---|---|
| 2 | 4 | 4 |
| 4 | 8 | 6 |
| 8 | 16 | 12 |

**Code, tooling and commits:**
- Pure TS domain, types via `z.infer`, typed violations, TDD with a red step shown, i18n parity across 4 locales, `useShallow`.
- Use the local binaries: `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/vite build`.
- Commit with `git commit -F <scratchpad file>`, never squash. Trailers:
  - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **The 2-to-3-level crossing without a preset.** DGX H100 at 256 nodes is 2-level with 64 leafs and 32 spines. At 288 nodes it is 3-level. Test in Task 2.
2. **Phases across the core tier.** Pro-rata core grows with the built pods, and day-one buys the full core in phase 1. Test in Task 2.
3. **A user who edits `blockingRatio` on a rail design.** The oversubscription shown matches `usedDown / leafUp`. Test in Task 1.
4. **A GB200 partial pod** (12 racks, so 2 pods per rail). The spines and core are counted on whole pods. Test in Task 2.
5. **Core and spine labels in the BOM and topology for a 3-level rail design.** The BOM does not show "Aggregation", and the fat-tree 3-level labels are unchanged. Test in Task 3.

---

### Task 1: Leaf uplink rule on rail designs

**Files:** modify `src/domain/engine/hpc/rail.ts`, `rail.test.ts`, `src/domain/engine/hpc-sizing.test.ts` (NVL72 fixtures), `docs/adr/0030-hpc-rail-optimized-fabrics.md` (amendment), and `docs/reference/rail-optimized-reference-architectures.md` (the "Presets in NetStack" fixture row).

**Interfaces:** Produces `railUsedDown(rail: RailParams, down: number): number`, which `railTargetDesign` uses for `down`/`up`.

- [ ] **Step 1: Failing tests.**
  - `railUsedDown({suNodes:32}, 32)` gives 32.
  - `railUsedDown({suNodes:144}, 72)` gives 72.
  - `railUsedDown({suNodes:18, susPerRailLeaf:2}, 64)` gives 36.
  - NVL72 table becomes `[[36, 8, 4], [72, 16, 6], [144, 32, 12]]`. Rename the test so it says that 4 SU is the documented gap (RA 8) and 8 SU now matches.
  - DGX H100 with 128 nodes and `blockingRatio: 2`: target `{ leafs: 32, spines: 8 }`, `down` 32, `up` 16, `oversubscriptionRatio` 2.
  - Every DGX H100 and GB300 fixture is unchanged.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement** the rule in `railTargetDesign` and `railBuilt`, so the pro-rata spines use `leafUp`.
- [ ] **Step 3: Docs.**
  - ADR-0030 amendment, dated 2026-11-29: the uplink rule, the user's decision, and the NVL72 before/after table.
  - Reference fixture row: the NVL72 values 4/6/12 against the RA's 4/8/12.
- [ ] **Step 4: Run** vitest and tsc. Expected: pass.
- [ ] **Step 5: Commit** `feat(hpc): rail leaf uplinks follow used downlinks`.

### Task 2: 3-level rail engine and GB200 preset

**Files:**
- `src/domain/engine/hpc/rail.ts`
- `src/domain/engine/hpc-sizing.ts`: `sizeFabric`; `countsAt`; `aggSpineTier`, whose links use the rail `spineUp`; `toBom`
- `src/domain/schemas/hpc-input.ts` (`podLeafs`)
- `src/domain/schemas/hpc-bom.ts`: `rail` fields; violation swap
- `src/domain/catalog/hpc-rail-presets.ts` (`dgx-gb200`)
- `hpcMessages.ts` and i18n in 4 locales (`violationRailPodLimit` and `violationTitle.HPC_RAIL_POD_LIMIT`; remove the leaf-limit keys)
- Tests: `rail.test.ts`, `hpc-sizing.test.ts`, `hpc-rail-presets.test.ts`
- `docs/adr/0031-hpc-rail-core-tier.md`

**Interfaces:**
- Produces:
  - `railTargetDesign(...)` now returns a `FatTreeDesign` with `levels: 2 | 3` plus `{ pods, spinesPerPod, spineUp, corePerGroup, podLeafs }`, or `{ pods, maxPods }` when over capacity.
  - `FabricBOM.rail` gains the fields listed in Global Constraints.
- Copy (en):
  - `violationRailPodLimit`: `"{{fabric}}: {{pods}} rail pods per plane exceed the {{maxPods}} core ports."`
  - title: `"Rail pod limit exceeded"`.

- [ ] **Step 1: Failing tests.** Use `quoteNodes = targetNodes` and `deployedNodes 0` unless stated.

```ts
it.each([[512, 128, 128, 64], [1024, 256, 256, 128], [2048, 512, 512, 256]])('DGX H100 %i nodes: 3 levels %i/%i/%i (RA Table 3)', ...)   // levels 3, aggregations/spines as RA spine/core
it.each([[288, 64, 48, 18], [576, 128, 96, 36], [1152, 256, 192, 72], [2304, 512, 384, 144]])('DGX GB200 %i trays: %i/%i/%i (RA)', ...) // rail.spinesPerPod 6, corePerGroup 3/6/12/24
```

  Further cases:
  - **Review Focus 1:** DGX H100 at 256 nodes is `levels 2`, `{ leafs: 64, spines: 32 }`. At 288 nodes it is `levels 3`.
  - **Review Focus 4:** GB200 at 216 trays (12 racks) gives leafs 48, `rail.pods` 8, aggregations 48, spines 18.
  - **Review Focus 2:** DGX H100 with deployed 512, quote 512, target 2048:
    - day-one: `toOrder` = `{ leafs: 128, aggregations: 128, spines: 0 }`;
    - pro-rata: `existing.spines` 64, `toOrder.spines` 64, plus an `HPC_RECABLING_REQUIRED` advisory.
  - **Cabling:** GB200 at 288 trays gives `aggregation-spine` links = 48 × 24 = 1152 and `leaf-upper` links = 64 × 18 = 1152.
  - **Pod limit:**
    - DGX H100 at 8224 nodes gives `{ code: 'HPC_RAIL_POD_LIMIT', fabric: 'compute', pods: 65, maxPods: 64 }` and `compute` null;
    - GB200 at 2320 trays gives pods 68.
  - **Preset:** the `dgx-gb200` preset parses, and its tech/NIC coherence passes the existing preset tests.

  Run them. Expected: FAIL. Paste the red lines.
- [ ] **Step 2: Implement** per Global Constraints.
  - Keep the 2-level path's results identical, apart from Task 1's rule.
  - Keep the fat-tree path untouched.
  - `aggSpineTier` uses `c.target.spineUp` when the design comes from rail. Otherwise it keeps `spineRadix − leafsPerPod`.
- [ ] **Step 3: Write ADR-0031,** "Rail-optimized core tier", in ADR-0030's layout. Cover:
  - the pod rules (preset follows the rails, automatic mixes them);
  - spines per pod from half the radix;
  - core groups and per-group counts;
  - the BOM tier mapping;
  - the GB200 "SU = rack" modelling;
  - the RA checks;
  - the uneven-fan-out note;
  - the QM9700 ⚠️ provenance.
- [ ] **Step 4: Run** vitest and tsc. Expected: pass.
- [ ] **Step 5: Commit** `feat(hpc): rail core tier and GB200 preset`.

### Task 3: Views — BOM, exports, topology, racks

**Files:** `HPCBOMPanel.tsx`, `exportHPCCsv.ts`, `pdf/HPCFabricPage.tsx`, `buildHPCTopologyGraph.ts`, `buildHPCNetworkRackDevices.ts`, `src/domain/engine/hpc/rail-groups.ts`, i18n in 4 locales (`hpc.bom.roleRailSpine`, `hpc.bom.roleRailCore`, `hpc.bom.railCoreBadge`), and their tests.

**Interfaces:**
- Consumes: `FabricBOM.rail` with `pods`, `spinesPerPod` and `corePerGroup` (Task 2); `levels`.
- Copy (en):
  - `roleRailSpine` "Spine";
  - `roleRailCore` "Core";
  - `railCoreBadge` `"{{pods}} pods · {{groups}} core groups"`. It is shown after the rail badge when `levels === 3`.

- [ ] **Step 1: Failing tests.** All use the DGX H100 BOM at 512 nodes (pods 4, 32 spines per pod, core per group 2).
  - **Panel:** the row labels read Leaf / Spine / Core, and the badge `4 pods · 32 core groups` is shown. A fat-tree 3-level BOM still shows Leaf / Aggregation / Spine (Review Focus 5).
  - **CSV:** the role column reads `Spine` for the aggregation row and `Core` for the spine row. The leaf notes end with `, 4 pods, 32 core groups`.
  - **PDF:** the header contains `4 pods`.
  - **Topology:** three rows. Aggregated spine entries are labelled `Pod 1`…`Pod 4` (32 each), and core entries `Group 1`…`Group 32` (2 each). Above 16 per tier, entries aggregate per pod or per group.
  - **Racks:**
    - each pod's spines start their own rack, labelled `compute Pod 1 S1`, with ids `hpc-compute-pod1-s1`;
    - the cores follow in their own racks, `compute Core G1.1`, ids `hpc-compute-core-g1-1`;
    - fat-tree racks are unchanged.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - The pod and group geometry goes in `rail-groups.ts`.
  - Spine index `s` (1…spinesPerPod) is in pod `p` (1…pods).
  - The core in group `g` (1…spinesPerPod) is index `j` (1…corePerGroup).
  - Only the devices to order are racked, numbered after the existing ones, as with leafs.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass.
- [ ] **Step 4: Commit** `feat(hpc): rail core tier in BOM, exports, topology and racks`.

### Task 4: Input and documentation

**Files:**
- `HPCInputAccordion.tsx`: a "Leafs per pod" `NumField` in the rail fields, compute only. 0 means automatic and maps to `undefined`, like `susPerRailLeaf`.
- i18n in 4 locales: `hpc.podLeafs`.
- `HPCInputAccordion.test.tsx`.
- `docs/userguide.md`: a "Core tier" subsection under the rail section, and an update to the Limits line.
- `docs/CHANGELOG.md`: a v7.4 bullet.
- `CLAUDE.md`: the rail line and the status line.
- The spec Status: set to `Implemented 2026-11-29`.

Copy (en): `podLeafs` "Leafs per pod".

- [ ] **Step 1: Failing tests.**
  - Picking `DGX GB200 SuperPOD` sets `rail` to `{ suNodes: 18, susPerRailLeaf: 1, podLeafs: 8 }`.
  - "Leafs per pod" shows 8.
  - Setting it to 0 gives `rail.podLeafs` undefined, and `HPCSizingInputSchema.safeParse(store input)` succeeds.
  - The preset select then reads Custom.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement** using the existing `susPerRailLeaf` pattern.
- [ ] **Step 3: Docs.**
  - Userguide: when 3 levels happen; pods, spines and core; the GB200 rack-as-SU note; the NVL72 change from the uplink rule; and `HPC_RAIL_POD_LIMIT` in Limits.
  - CHANGELOG v7.4 and CLAUDE.md lines.
- [ ] **Step 4: Run** vitest, tsc and `vite build`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(hpc): rail core tier input and docs`.
