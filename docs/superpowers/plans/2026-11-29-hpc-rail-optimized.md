# HPC Rail-Optimized Fabrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a rail-optimized architecture for the HPC compute fabric. It is sized in scalable units (SUs) from NVIDIA reference architectures, with three presets, and the result reaches the BOM, cabling, topology and rack elevation.

**Architecture:**
- A new pure module, `src/domain/engine/hpc/rail.ts`, computes rail leafs per plane from the started SUs.
- Spines come from the existing `upperTierCount` divisor rule, fed with the rail leaf count, under the existing day-one / pro-rata policies.
- `sizeFabric` switches to the rail functions only for the compute fabric when `rail` is set. Planes, UFM, cabling and advisories reuse the ADR-0029 code path.
- `FabricBOM.rail` carries the SU and rail geometry that the views need.

**Tech Stack:** TypeScript strict, Zod v4, React 19, Zustand v5, @xyflow/react, @react-pdf/renderer, react-i18next (en/fr/de/it), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-hpc-rail-optimized-design.md`. Research tables are in `docs/reference/rail-optimized-reference-architectures.md`.

## Global Constraints

- **Input shape (plan ruling).** The spec's `architecture` + `suNodes` + `susPerRailLeaf` become one optional object on `FabricInputSchema`: `rail: z.object({ suNodes: int ≥ 1, susPerRailLeaf: int ≥ 1 optional }).optional()`. Absent means fat-tree; present means rail-optimized. The UI shows it as the select "Fat-tree | Rail-optimized".
- **Compute only.** `rail` is honoured only on the compute fabric. On storage, the engine ignores it and sizes a fat-tree.
- **No store change.** The persisted store needs no version bump: `rail` is optional.
- **Rails per plane:** `railsPerPlane = linksPerNode / planes`, using the existing `linksPerNode = nicsPerNode × cabledCages × linksPerCage(speed)`. The rail count per SU per rail is `suNodes`.
- **Started SUs:** `startedSUs(nodes) = ceil(nodes / suNodes)`.
- **SUs per leaf group, k:** when `suNodes ≤ down`, `k = min(floor(down / suNodes), susPerRailLeaf ?? ∞)` and `leafsPerRailPerGroup m = 1`. Otherwise `k = 1` and `m = ceil(suNodes / down)`.
- **Leafs per plane:** `railsPerPlane × m × ceil(startedSUs / k)`. The cage-aligned `down`/`up` split for the blocking ratio is unchanged (`splitLeafPorts`).
- **Spines per plane:**
  - target and day-one: `upperTierCount(targetLeafsPerPlane, up, spineRadix, 2)`;
  - pro-rata: the same call with the leafs built at that phase point;
  - `spinesBeforeRounding = max(2, ceil(leafs × up / spineRadix))`.
- **Rail limit:** rail designs are always 2 levels. If the target leafs per plane exceed `spineRadix`, the new blocking violation `HPC_RAIL_LEAF_LIMIT { fabric, leafs, maxLeafs }` fires and the fabric is not sized. Values are per plane.
- **Partial-SU advisory:** `HPC_RAIL_PARTIAL_SU { fabric, nodes, suNodes, freeSlots }`. It is raised for the quote point (`deployedNodes + quoteNodes`) and for `targetNodes` when `nodes % suNodes ≠ 0` and `nodes > 0`, and only once when both points have the same node count. It is never raised for the existing phase.
- **Cabling.** Node-leaf links, cables and NIC optics use the real node count, unchanged. Leaf-upper links are `leafs × up`, unchanged. Everything else follows ADR-0029: totals × P, UFM per plane.
- **Presets** (`src/domain/catalog/hpc-rail-presets.ts`). They write only the fields shown below, force `blockingRatio: 1`, and never touch node counts, phases or racks.

  | Preset id | Label | tech | nicModel | nicsPerNode | linkSpeedGbps | leaf = spine | planes | nodeLeafMedium | rail |
  |---|---|---|---|---|---|---|---|---|---|
  | `dgx-h100` | DGX H100/B200 SuperPOD | infiniband | CX7-OSFP | 8 | 400 | QM9700 | 1 | optics | `{ suNodes: 32 }` |
  | `dgx-gb300` | DGX GB300 SuperPOD | infiniband | CX8-C8180 | 4 | 800 | Q3400-RD | 1 | optics | `{ suNodes: 144 }` |
  | `nvl72-gb300-spx` | NVL72 GB300 Spectrum-X | ethernet | CX8-C8180 | 4 | 400 | SN5600 | 2 | optics | `{ suNodes: 18, susPerRailLeaf: 2 }` |

- **Q3400-RD:** new catalog entry with the Q3400-RA geometry: InfiniBand, 72 cages, `portsPerCage: { 800: 2 }`, `laneGbps: 200`. Verified only if an official source is found; otherwise `verified: false`.
- **`planes = 1` and fat-tree inputs change nothing:** every existing expected value stays unchanged.
- **Code rules:** pure TS domain, types via `z.infer`, typed violations, TDD with a red step shown, i18n parity in 4 locales, `useShallow` for Zustand selectors.
- **Tooling:** use local binaries only: `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/vite build`.
- **Commits:** `git commit -F <scratchpad file>`, never squash, trailers `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`.

## Review Focus

1. **A user who edits a preset field afterwards.** For example, NVL72 switched to `planes: 1`, which gives 8 rails. The rail rule must re-size from the edited values with no stale preset state. Test in Task 2.
2. **The phases of a rail design.** With `deployedNodes` 32, `quoteNodes` 32 and `targetNodes` 128 on DGX H100, the quote orders exactly one SU's leafs: 8. Pro-rata spines grow with the built leafs. Test in Task 2.
3. **Rail set on the storage fabric**, for example by a hand-edited profile. Storage is still sized as a fat-tree, and its `FabricBOM.rail` is `null`. Test in Task 2.
4. **`suNodes` larger than the target node count** (a single partial SU). The leafs for one SU are bought, the advisory fires, and nothing crashes. Test in Task 2.
5. **Rack and topology views with `susPerRailLeaf` 2 and an odd number of SUs** (NVL72, 3 SUs, so 2 groups). The last group's rack is labelled "SU 3" and not "SU 3–4". Test in Task 4.

---

### Task 1: Q3400-RD, rail presets, reference and ADR-0030

**Files:**
- Modify: `src/domain/catalog/hpc.ts` (add `'Q3400-RD'` to `HPC_SWITCH_MODEL_IDS` and `HPC_SWITCH_CATALOG`)
- Create: `src/domain/catalog/hpc-rail-presets.ts`
- Test: `src/domain/catalog/hpc.test.ts`, `src/domain/catalog/hpc-rail-presets.test.ts`
- Modify: `docs/reference/hpc-ai-hardware-catalog.md` (Q3400-RD row), `docs/reference/rail-optimized-reference-architectures.md` (new section "Presets in NetStack")
- Create: `docs/adr/0030-hpc-rail-optimized-fabrics.md`

**Interfaces:**
- Produces:
  - `RAIL_PRESET_IDS = ['dgx-h100', 'dgx-gb300', 'nvl72-gb300-spx'] as const`, `type RailPresetId`.
  - `RAIL_PRESETS: Record<RailPresetId, { label: string; sourceUrl: string; fields: Pick<FabricInput, 'tech' | 'nicModel' | 'nicsPerNode' | 'linkSpeedGbps' | 'leafModel' | 'spineModel' | 'planes' | 'blockingRatio' | 'nodeLeafMedium' | 'rail'> }>`.
  - `applyRailPreset(f: FabricInput, id: RailPresetId): FabricInput`, which returns `{ ...f, ...RAIL_PRESETS[id].fields }`.
  - The `FabricInput.rail` field itself comes from Task 2. Because of that, this task's `fields` type needs `rail`, so this task adds the `rail` schema field (see Task 2, Interfaces) and Task 2 then consumes it.

- [ ] **Step 1: Research the Q3400-RD.** Use WebSearch "extended", then the NVIDIA docs; a vendor doc on a mirror counts as ✅. Find its ports, cages, U height and the difference from the RA (cooling/variant). Record the row with ✅/⚠️ and its URL.
- [ ] **Step 2: Failing tests.**
  - `HPC_SWITCH_CATALOG['Q3400-RD']` matches `{ tech: 'infiniband', cages: 72, portsPerCage: { 800: 2 }, laneGbps: 200 }`.
  - Every preset's `fields` parse with `FabricInputSchema.partial()`.
  - Each preset's leaf/spine tech equals its `tech`, and its NIC offers `linkSpeedGbps` on that tech.
  - `applyRailPreset(DEFAULT_HPC_INPUT.compute, 'nvl72-gb300-spx')` has `planes: 2`, `blockingRatio: 1` and `rail: { suNodes: 18, susPerRailLeaf: 2 }`.

  Run them; expected FAIL.
- [ ] **Step 3: Implement.**
  - Add `rail` to `FabricInputSchema` as given in the Global Constraints.
  - Add the catalog entry and the presets module. `sourceUrl` values come from `docs/reference/rail-optimized-reference-architectures.md` sections 2, 4 and 6.
- [ ] **Step 4: Docs.**
  - The reference "Presets in NetStack" table: the preset values above, plus the RA fixture results from spec §4, including the NVL72 8-SU spine gap (16 vs 12).
  - ADR-0030, in ADR-0029's layout. Record:
    - rule plus presets;
    - the started-SU leaf rule with `k`/`m`;
    - `susPerRailLeaf`;
    - spines by divisor rule;
    - `HPC_RAIL_LEAF_LIMIT`;
    - the partial-SU advisory;
    - the `rail` object input shape;
    - the RA fixture results;
    - deferrals: GB200 core tier, HGX B300, rail on storage.
- [ ] **Step 5: Run** vitest and tsc. Expected: pass.
- [ ] **Step 6: Commit** with message `feat(hpc): Q3400-RD, rail presets and ADR-0030`.

### Task 2: Rail engine

**Files:**
- Create: `src/domain/engine/hpc/rail.ts`, `src/domain/engine/hpc/rail.test.ts`
- Modify: `src/domain/engine/hpc-sizing.ts` (`sizeFabric`, `countsAt`, advisories)
- Modify: `src/domain/schemas/hpc-bom.ts` (`FabricBOM.rail`, violation, advisory)
- Modify: `src/features/sizing/hpc/hpcMessages.ts` (two cases); i18n 4 locales (`hpc.bom.violationRailLeafLimit`, `hpc.bom.advisoryRailPartialSU`)
- Test: `src/domain/engine/hpc-sizing.test.ts`

**Interfaces:**
- Consumes: `FabricInput.rail` (Task 1), `upperTierCount` and `splitLeafPorts` from `fat-tree.ts`.
- Produces:
  - `railGroups(suNodes: number, susPerRailLeaf: number | undefined, down: number): { k: number; m: number }`.
  - `railLeafsPerPlane(nodes: number, rail: { suNodes: number; susPerRailLeaf?: number }, railsPerPlane: number, down: number): number`. Returns 0 when `nodes` ≤ 0.
  - `FabricBOMSchema.rail`: `z.object({ suNodes, railsPerPlane, susPerGroup: k, leafsPerRailPerGroup: m, targetSUs }).nullable()`. All are int counts. It is `null` for fat-tree and for storage.
  - Violation `{ code: 'HPC_RAIL_LEAF_LIMIT', fabric, leafs, maxLeafs }`.
  - Advisory `{ code: 'HPC_RAIL_PARTIAL_SU', fabric, nodes, suNodes, freeSlots }`.
  - Copy (en):
    - `violationRailLeafLimit`: `"{{fabric}}: {{leafs}} rail leafs per plane exceed the {{maxLeafs}} spine ports; a core tier is needed."`
    - `advisoryRailPartialSU`: `"{{fabric}}: {{nodes}} nodes fill a partial SU of {{suNodes}}; the rail leafs are bought for the full SU ({{freeSlots}} free slots)."`

The RA fixtures use `quoteNodes = targetNodes`, `deployedNodes 0`, and the preset applied to the compute fabric with `applyRailPreset`:

- [ ] **Step 1: Failing unit tests in `rail.test.ts`.**
  - `railGroups(32, undefined, 32)` gives `{k:1,m:1}`.
  - `railGroups(144, undefined, 72)` gives `{k:1,m:2}`.
  - `railGroups(18, 2, 64)` gives `{k:2,m:1}`.
  - `railGroups(18, undefined, 64)` gives `{k:3,m:1}`.
  - `railLeafsPerPlane(40, {suNodes:32}, 8, 32)` gives 16.
  - `railLeafsPerPlane(0, …)` gives 0.
  - `railLeafsPerPlane(54, {suNodes:18, susPerRailLeaf:2}, 4, 64)` gives 8 (3 SUs make 2 groups).
- [ ] **Step 2: Failing engine tests in `hpc-sizing.test.ts`**, in `describe('calculateHPCBOM rail-optimized')`:

```ts
it.each([[32, 8, 4], [64, 16, 8], [96, 24, 16], [128, 32, 16]])('DGX H100 %i nodes: %i leafs, %i spines (RA table)', ...)
it.each([[288, 16, 8], [576, 32, 18], [1152, 64, 36], [2304, 128, 72]])('DGX GB300 %i trays: %i leafs, %i spines (RA table)', ...)
it.each([[36, 8, 4], [72, 16, 8], [144, 32, 16]])('NVL72 GB300 %i trays: %i leafs, %i spines (RA: 12 at 144, documented gap)', ...)
```

  More tests:
  - DGX H100 with 40 nodes: target leafs 16. One `HPC_RAIL_PARTIAL_SU` advisory `{ nodes: 40, suNodes: 32, freeSlots: 24 }`. Node-leaf links are 320 (40 × 8).
  - Phases (Review Focus 2), DGX H100 with deployed 32, quote 32, target 128:
    - day-one: `toOrder` is `{ leafs: 8, spines: 0 }`, `existing.spines` 16;
    - pro-rata: `existing.spines` 4, `toOrder.spines` 4.
  - Leaf limit: DGX H100 with `targetNodes` 2080 (65 SU) gives `compute` null and the violation `{ code: 'HPC_RAIL_LEAF_LIMIT', fabric: 'compute', leafs: 520, maxLeafs: 64 }`.
  - Review Focus 1: NVL72 preset then `planes: 1`, 36 trays, gives 8 rails, `FabricBOM.rail.railsPerPlane` 8, and target leafs 8.
  - Review Focus 3: storage `{ ...base.compute, rail: { suNodes: 32 } }` sizes the same as without `rail`, and `storage.rail` is `null`.
  - Review Focus 4: DGX H100 with `targetNodes` 10 and `quoteNodes` 10 gives 8 leafs, and the advisory has `freeSlots` 22.
  - Fat-tree identity: `calculateHPCBOM(base).compute?.rail` is `null`, and every existing test is unchanged.
- [ ] **Step 3: Run**, expected FAIL. Paste the red lines.
- [ ] **Step 4: Implement.**
  - Write `rail.ts` as pure functions.
  - In `sizeFabric`, when `fabric === 'compute' && f.rail`:
    - build a rail target `FatTreeDesign` with `levels: 2`, `leafs` from `railLeafsPerPlane(targetNodes…)`, spines per the Global Constraints, `leafsPerPod: 0`, and `maxEndpoints = spineRadix × down`;
    - raise `HPC_RAIL_LEAF_LIMIT` before sizing;
    - make `countsAt` use the rail built counts instead of `builtSwitches`.
  - Keep the fat-tree path byte-identical.
  - Add the advisory, `toBom`'s `rail`, the message cases and the i18n.
- [ ] **Step 5: Run** vitest and tsc. Expected: pass.
- [ ] **Step 6: Commit** with message `feat(hpc): rail-optimized fabric sizing`.

### Task 3: BOM panel, CSV and PDF

**Files:**
- Modify: `src/features/sizing/hpc/HPCBOMPanel.tsx`, `src/features/export/exportHPCCsv.ts`, `src/features/export/pdf/HPCFabricPage.tsx`; i18n 4 locales (`hpc.bom.railBadge`)
- Test: `HPCBOMPanel.test.tsx`, `exportHPCCsv.test.ts`, `exportHPCPdf.test.ts`

**Interfaces:**
- Consumes: `FabricBOM.rail` (Task 2).
- Copy (en): `railBadge`: `"Rail-optimized · {{sus}} SU · {{rails}} rails"`, where `sus = rail.targetSUs` and `rails = rail.railsPerPlane`.

- [ ] **Step 1: Failing tests.**
  - Panel: a DGX H100 128-node BOM shows `Rail-optimized · 4 SU · 8 rails`. A fat-tree BOM shows no rail badge.
  - CSV: the leaf row notes for the H100 BOM end with `; rail-optimized, 4 SU of 32 nodes, 8 rails`. Fat-tree notes are unchanged.
  - PDF: the header contains `rail-optimized, 4 SU`.

  Run them; expected FAIL.
- [ ] **Step 2: Implement.** Follow the planes badge, notes and header patterns from ADR-0029 Task 3. Rail text comes after the planes text when both are present.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass.
- [ ] **Step 4: Commit** with message `feat(hpc): show rail-optimized in BOM and exports`.

### Task 4: Topology and rack elevation

**Files:**
- Modify: `src/features/topology/hpc/buildHPCTopologyGraph.ts`, `src/features/rack-elevation/utils/buildHPCNetworkRackDevices.ts`
- Test: their test files

**Interfaces:**
- Consumes: `FabricBOM.rail`: `{ suNodes, railsPerPlane, susPerGroup, leafsPerRailPerGroup, targetSUs }`. Counts are totals.
- **SU groups:**
  - leafs per group per plane = `railsPerPlane × leafsPerRailPerGroup`;
  - number of target groups = `targetLeafs / planes / leafsPerGroup`;
  - group `g` (1-based) covers SU `(g−1)·susPerGroup + 1` to `min(g·susPerGroup, targetSUs)`.
- **Label rules:**
  - SU label `SU a–b`, or `SU a` when a = b;
  - rail leaf label `R{r}`, or `R{r}.{j}` when `leafsPerRailPerGroup` > 1.

- [ ] **Step 1: Failing tests.**
  - Topology, DGX H100 at 64 nodes (16 leafs ≤ 16): 16 leaf nodes. Their `data.label` values (add an optional `label` to `SwitchNodeData` if it doesn't exist) are `SU 1 · R1` … `SU 2 · R8`.
  - Topology, DGX H100 at 128 nodes (32 leafs > 16): aggregated per SU group. The leaf nodes are 4 entries labelled `SU 1` … `SU 4`, with `count` 8 each.
  - Topology, fat-tree: unchanged.
  - Rack, DGX H100 at 64 nodes (all to order):
    - the leaf devices of group 1 sit in their own rack, labelled `compute SU 1 R1`… with ids `hpc-compute-su1-r1`;
    - group 2 starts a new rack;
    - spines follow in their own racks.
  - Rack, NVL72 at 54 trays (3 SUs, k = 2, dual plane):
    - plane 1 groups are labelled `SU 1–2` and `SU 3` (Review Focus 5);
    - ids follow the same pattern with plane parts `p1`/`p2`, as in ADR-0029.
  - Rack, fat-tree: unchanged.

  Run them; expected FAIL.
- [ ] **Step 2: Implement.** When `rail` is non-null, build the leaf entries per SU group from the formulas above, for one plane in the topology and for each plane in the racks. Only the leafs to order are racked. Their group numbering starts after the existing groups: `existing.leafs / planes / leafsPerGroup`. The rest of each view is unchanged.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass.
- [ ] **Step 4: Commit** with message `feat(hpc): rail SU groups in topology and racks`.

### Task 5: Inputs and documentation

**Files:**
- Modify: `src/features/input/HPCInputAccordion.tsx` (compute fabric only); i18n 4 locales (`hpc.architecture`, `hpc.archFatTree`, `hpc.archRail`, `hpc.railPreset`, `hpc.suNodes`, `hpc.susPerRailLeaf`, `hpc.railPresetCustom`)
- Modify: `docs/userguide.md`, `docs/CHANGELOG.md` (v7.3 bullet), `CLAUDE.md` (HPC section line and status), the spec Status → `Implemented 2026-11-29`
- Test: `HPCInputAccordion.test.tsx`

**Interfaces:**
- Consumes: `RAIL_PRESETS`, `applyRailPreset` (Task 1); `FabricInput.rail`.
- Copy (en): `architecture` "Architecture"; `archFatTree` "Fat-tree"; `archRail` "Rail-optimized"; `railPreset` "Reference architecture"; `railPresetCustom` "Custom"; `suNodes` "Nodes per SU"; `susPerRailLeaf` "SUs per rail leaf".

- [ ] **Step 1: Failing tests.**
  - The compute fabric has the select `Architecture`, defaulting to Fat-tree. The storage fabric has none.
  - Choosing Rail-optimized sets `compute.rail` to `{ suNodes: 32 }`, and shows `Reference architecture`, `Nodes per SU` and `SUs per rail leaf`.
  - Picking `NVL72 GB300 Spectrum-X` sets `planes` 2, `linkSpeedGbps` 400, `leafModel` SN5600 and `rail` `{ suNodes: 18, susPerRailLeaf: 2 }`, and leaves `targetNodes` unchanged.
  - Editing `Nodes per SU` afterwards shows the preset select as `Custom`, because the values no longer equal any preset.
  - Choosing Fat-tree removes `rail`.

  Run them; expected FAIL.
- [ ] **Step 2: Implement.**
  - Use the existing `SelField` and `NumField` patterns. Every change goes through `normalizeFabric`, which must keep `rail` untouched.
  - The preset select's value is the id whose `fields` all equal the current values, otherwise `custom`. Picking `custom` does nothing.
- [ ] **Step 3: Docs.**
  - Userguide: a "Rail-optimized fabrics" subsection covering SUs, rails, the started-SU leafs, the presets with their RA sources, the partial-SU advisory, the leaf limit, and the NVL72 spine gap.
  - CHANGELOG: a v7.3 bullet.
  - CLAUDE.md: the line "Rail-optimized: compute only, leafs per started SU, spines by divisor rule (ADR-0030)", and the status line.
- [ ] **Step 4: Run** vitest, tsc and `vite build`. Expected: all pass.
- [ ] **Step 5: Commit** with message `feat(hpc): rail-optimized inputs and docs`.
