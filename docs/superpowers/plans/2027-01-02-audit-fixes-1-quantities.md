# Audit Fixes, Pull Request 1: Quantities — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every quantity, length and rack count in the Ethernet, three-tier, FC and converged parts lists describes something that can be built.

**Architecture:** Fixes go in the pure engines (`src/domain/engine/`). One new domain helper packs switches into racks and is used by both the engines (counts) and the rack drawings (contents). Screens and exports change only to show the new values.

**Tech Stack:** TypeScript strict, Zod 4, Vitest, React 19, i18next.

**Spec:** `docs/superpowers/specs/2027-01-02-audit-fixes-design.md` (§5.1 and §8)

## Global Constraints

- Domain code has no React. Types come from Zod. No `any`.
- Ethernet and FC stay parallel (ADR-0009).
- New interface text exists in en, fr, de and it. CSV and PDF text stays English.
- CSV columns do not change.
- No new dependency. Never squash. Subagents run on sonnet.
- Tests: `./node_modules/.bin/vitest run <file>`; the full suite runs as `--shard=1/3`, `2/3`, `3/3` in parallel.
- Before the pull request: `tsc --noEmit`, `biome check . --diagnostic-level=error`, full suite, `vite build`.

## Review Focus

1. Mid-rack placement with 2U or taller servers: no server overlaps a switch (Task 1).
2. A rack selector left on a network rack that no longer exists after an input change: shows an empty rack, no crash (Task 2).
3. Border leaf count above 0 with model `none`: no cables, no spine ports (Task 5).
4. Three-tier whose core is exactly full before border leafs are added: one more core is added (Task 5).
5. Empty racks (0 servers) with border leafs: counts stay finite, no `NaN` (Task 5).

---

### Task 1: Switch heights and rack packing (finding 9, Ethernet and three-tier)

**Files:**
- Create: `src/domain/engine/rack-packing.ts`, `src/domain/engine/rack-packing.test.ts`
- Modify: `src/domain/engine/sizing.ts`, `src/domain/engine/three-tier-sizing.ts`, `src/features/rack-elevation/utils/buildRackDevices.ts`, `buildThreeTierRackDevices.ts`, `buildHPCNetworkRackDevices.ts`, `src/features/rack-elevation/RackElevationTab.tsx`
- Test: the matching `*.test.ts` files

**Interfaces — Produces:**
- `packRacks<T extends { uHeight: number }>(devices: readonly T[], rackU: number): T[][]` — in order, a device never spans two racks (moved from `buildHPCNetworkRackDevices.ts`, which imports it)
- `switchU(model: SwitchModelId): number` in `rack-packing.ts` — catalog `uHeight`, default 1
- `layoutServerRack(switches: Omit<RackDevice,'uSlot'>[], rackIndex: number, serverCount: number, serverU: number, positioning, rackSizeU: number): RackDevice[]` in `buildRackDevices.ts` — places the switch group with `positionDeviceGroup`, then servers upward from U1, each in the first run of `serverU` free slots
- `buildNetworkRackDevices(bom): RackDevice[][]` and `buildThreeTierNetworkRackDevices(bom): RackDevice[][]` — one entry per network rack

- [ ] **Step 1: Write failing tests**
  - `packRacks`: heights `[14,14,14,14]` in 42U gives racks of 3 and 1; `[2,14,14]` in 24U gives `[[2,14],[14]]`; `[]` gives `[]`.
  - `calculateBOM` with `S5296F-ON`, one 42U rack, 39 servers of 1U: `RACK_CAPACITY_EXCEEDED` with `usedU: 44, totalU: 42`.
  - `calculateThreeTierBOM` with 150 racks of 16 servers, 24U, `Z9264F-ON` aggregation: 20 aggregation, 3 core, `networkRacks` is 2.
  - `buildRackDevices` with `S5296F-ON` in 42U, top of rack: OOB at U38, Leaf B at U39 (2U), Leaf A at U41 (2U).
  - `buildRackDevices`, middle of rack, 42U, 12 servers of 2U: no two devices share a slot.
  - For the three-tier case above, `buildThreeTierNetworkRackDevices(bom).length` equals `bom.networkRacks`, and no rack exceeds 24U.
- [ ] **Step 2: Run them; expect the failures above**
- [ ] **Step 3: Implement.** Overhead is `1 + 2 × switchU(model)` in both engines. Packing order: spines then border leafs; aggregation, core, then border leafs. `RackElevationTab` shows entry `n` for `net-n`, or an empty rack when missing. Update existing tests only for the new `[][]` return type.
- [ ] **Step 4: Run rack-elevation and engine tests; expect PASS**
- [ ] **Step 5: Commit** `fix(racks): use catalog switch heights and pack network racks`

### Task 2: Converged racks (finding 9, converged)

**Files:**
- Modify: `src/domain/engine/converged-sizing.ts`, `src/features/rack-elevation/utils/buildConvergedRackDevices.ts`, `src/features/rack-elevation/ConvergedRackElevationTab.tsx`
- Test: `converged-sizing.test.ts`, new `buildConvergedRackDevices.test.ts`

**Interfaces:**
- Consumes: Task 1's `packRacks`, `switchU`, `layoutServerRack`
- Produces: `buildConvergedServerRack(bom: ConvergedBOM, rackIndex: number): RackDevice[]`, `buildConvergedNetworkRacks(bom: ConvergedBOM): RackDevice[][]`

- [ ] **Step 1: Write failing tests**
  - One 42U rack, FC on with `G720`: the server rack holds 2 FC switches; `buildConvergedNetworkRacks` holds none.
  - Three racks, 24U, `X7-8`: `networkRacks` is 2, equals `buildConvergedNetworkRacks(bom).length`, and the FC switches come after the spines.
  - One rack, `S5296F-ON`, 36 servers, `G720`: `RACK_CAPACITY_EXCEEDED` with `usedU: 43`.
  - Tab test: three racks with FC shows no "FC Network Rack" entry; with the selector on a network rack, reducing the racks to one does not throw.
- [ ] **Step 2: Run them; expect FAIL**
- [ ] **Step 3: Implement.** The engine and the drawing pack the same order: Ethernet network switches, fabric A, fabric B. The selector lists `bom.networkRacks` network racks. Remove `buildFCNetworkRackDevices` if nothing else uses it, and the `fcNetworkRack*` translation keys in all four files.
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit** `fix(converged): draw FC switches where the engine counts them`

### Task 3: Real cable lengths (finding 8 and the single-rack 0 m)

**Files:**
- Modify: `src/domain/engine/cable-length.ts`, `src/features/sizing/BOMPanel.tsx`, `src/features/export/exportCsv.ts`, `exportThreeTierCsv.ts`, `pdf/BOMPage.tsx`, `pdf/ThreeTierBOMPage.tsx`, the four `translation.json`
- Create: `src/features/export/cableLengthText.ts`
- Test: `cable-length.test.ts`, `exportCsv.test.ts`, `exportThreeTierCsv.test.ts`

**Interfaces — Produces:**
- `applySlackAndRoundToSku(rawM: number): number`; `MAX_SKU_M = 10`; the `CableSkuM` type goes away where it no longer holds
- `cableLengthText(m: number): string` — `10m`, or `120m (over 10 m: measure on site)`
- i18n key `bom.lengthCustom` with `{{m}}`, same meaning

- [ ] **Step 1: Write failing tests**
  - `applySlackAndRoundToSku(8.7)` is 11 (replaces the old cap test); `(103.734)` is 120; `(4.4)` stays 10.
  - Leaf-spine length, 42U, 600 mm pitch, adjacent: 1 rack is 5 (replaces the old 0 test), 3 racks is 10, 10 racks is 12.
  - Three-tier access-to-aggregation: 1 rack is 5, 10 racks is 12; aggregation-to-core is 5 in both.
  - CSV for a 50 m patch panel: the Leaf-Spine schedule note is `SKU: 120m (over 10 m: measure on site)`.
- [ ] **Step 2: Run them; expect FAIL**
- [ ] **Step 3: Implement.** Access-to-aggregation uses the leaf-spine formula; aggregation-to-core keeps one pitch. Update the CABLE-05 comment and vectors.
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit** `fix(cables): report real lengths over 10 m and for single racks`

### Task 4: Copper warning per link (finding 5)

**Files:**
- Modify: `src/domain/catalog/cables.ts`, `src/domain/engine/cable-length.ts`, `sizing.ts`, `three-tier-sizing.ts`, `src/features/export/connectivity.ts`, `docs/reference/ethernet-hardware-catalog.md`
- Test: `sizing.test.ts`, `three-tier-sizing.test.ts`, `connectivity.test.ts`

**Interfaces — Produces:**
- `CABLE_CATALOG.DAC.maxDistanceBySpeed = { 25: 3, 100: 5, 400: 2 }`, and `speedGbE` gains 400 for DAC
- `dacLimitM(speedGbE: number): number` and `worstDacLink(links: { lengthM: number; speedGbE: number }[]): { lengthM: number; limitM: number } | null` in `cable-length.ts` — the link over its limit by most, else null

- [ ] **Step 1: Write failing tests** (DAC, 42U, adjacent, 600 mm)
  - 100G, 10 racks: one `DAC_DISTANCE_ADVISORY`, `computedDistanceM: 12, dacLimitM: 5`.
  - 25G, 1 rack: none (5 m at 100G). 25G, 3 racks: `10` against `5`.
  - Three-tier with `Z9332F-ON` aggregation, 1 rack: `5` against `2` (the 400G link). With `Z9264F-ON` and 10 racks: `12` against `5`, and only one warning.
  - `connectivity`: for the 1-rack 25G case the Leaf-Spine row's `reachM` is 5 and its reason is `withinCopper`.
- [ ] **Step 2: Run them; expect FAIL**
- [ ] **Step 3: Implement.** Only links between switches are checked. `PATCH_PANEL_RECOMMENDED.dacLimitM` uses the leaf or access uplink speed. Existing tests expecting a limit of 3 for these links now expect 5.
- [ ] **Step 4: Run, including `src/domain/catalog` and `src/features/reference`; expect PASS**
- [ ] **Step 5: Commit** `fix(cables): check copper reach per link length and speed`

### Task 5: Border leafs (finding 4)

**Files:**
- Modify: `src/domain/schemas/bom.ts`, `three-tier-bom.ts`, `src/domain/engine/sizing.ts`, `three-tier-sizing.ts`, `src/features/sizing/kpiTotals.ts`, `BOMPanel.tsx`, `converged/ConvergedBOMPanel.tsx`, `src/features/export/exportCsv.ts`, `exportThreeTierCsv.ts`, `connectivity.ts`, `pdf/BOMPage.tsx`, `pdf/ThreeTierBOMPage.tsx`, the four `translation.json`, `docs/adr/0011-spine-minimum-two.md`
- Test: engine, CSV, connectivity and panel tests; typed fixtures gain `borderLeafCables: 0`

**Interfaces — Produces:** required `borderLeafCables: z.number().int().min(0)` on `NetworkBOM` and `ThreeTierBOM`; i18n `bom.borderLeafCables` and `connectivity.borderLeaf`

- [ ] **Step 1: Write failing tests**
  - 16 racks, 2 × `S5248F-ON` border leafs, fiber: `borderLeafCables` 4, `qsfp28Count` 136, `SPINE_CAPACITY_EXCEEDED` with `leafCount: 34, maxLeafs: 32`.
  - Model `none` with count 2: `borderLeafCables` 0 and no violation.
  - 1 empty rack with 2 border leafs: every numeric BOM field is finite.
  - Three-tier, 3 racks, 32 uplinks per aggregation: 2 core switches without border leafs; with 2 × `S5248F-ON`, 3 core switches and `borderLeafCables` 6.
  - Both CSVs contain a `Cable,Border Leaf` row with that quantity and `100G`, and none when it is 0.
  - `closCables` and `threeTierCables` include the field.
- [ ] **Step 2: Run them; expect FAIL**
- [ ] **Step 3: Implement.** Links per border leaf are `min(upper switches, border model uplinkPorts)`. The core count is the smallest `c ≥ 2` where `c × core ports ≥ aggregation uplinks + border leafs × min(c, border uplinkPorts)`. Length is the leaf-spine or access-to-aggregation length. Show the row on screen, in both CSVs, both PDF pages and the connectivity table only when above 0. Amend ADR-0011 with the new formula and the date.
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit** `fix(ethernet): count border leaf links on spines and core`

### Task 6: FC ring and per-array storage ports (findings 17 and 10)

**Files:**
- Modify: `src/domain/engine/fc-sizing.ts`, `src/domain/schemas/fc-input.ts`, `converged-input.ts` (comments), `src/features/export/pdf/FCInputsPage.tsx`, `FCViolationsPage.tsx`, the four `translation.json`, `docs/userguide.md`, `docs/adr/0010-fc-isl-fan-in-ratio.md`
- Test: `fc-sizing.test.ts`, `buildFCTopologyGraph.test.ts`

- [ ] **Step 1: Write failing tests**
  - 8 servers with 2 HBA ports, 8 arrays of 32 ports, `G710`: 7 switches per fabric, `islPortsPerFabric` 7, `islCables` 14, no `FC_ISL_UNDERPROVISIONED`; the diagram has 7 ISL edges per fabric.
  - 4 arrays of 16 ports: `storagePortsPerFabric` 32 (this already passes; it pins the decided meaning).
- [ ] **Step 2: Run them; expect the first to FAIL**
- [ ] **Step 3: Implement.** `calculateIslCount` takes the switch count and returns `max(switchCount, ceil(host ports / 7))`; drop its unused storage parameter. Labels say "Storage Target Ports per Array" and help says "FC target ports on each storage array" in four languages; the fan-in message says the minimum is "in total, across all arrays". In the user guide, per-fabric ports are `storageTargetPorts × storageArrayCount / 2`. Amend ADR-0010.
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit** `fix(fc): connect every switch in a ring, label storage ports per array`

### Task 7: Documentation and release checks

**Files:** Modify `docs/CHANGELOG.md`, `docs/userguide.md`, `CLAUDE.md` (Sizing Formulas)

- [ ] **Step 1:** Add an Unreleased changelog entry listing each fix and which designs now give different numbers: border leafs, `S5296F-ON` or `Z9264F-ON`, runs over 10 m, single-rack leaf-spine, copper warnings, and FC fabrics with many storage ports and few hosts.
- [ ] **Step 2:** Update the spine, cable and FC formulas in `CLAUDE.md` and the user guide.
- [ ] **Step 3:** Run types, lint, the three test shards and the build. Expected: all exit 0.
- [ ] **Step 4:** Commit `docs: record quantity fixes`, push, and open the pull request.
