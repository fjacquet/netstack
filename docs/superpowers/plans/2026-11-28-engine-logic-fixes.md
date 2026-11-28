# Engine Logic Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the sizing-engine logic bugs found in review, each pinned by a failing test first.

**Architecture:** Pure-function engines in `src/domain/engine/`. Each fix = failing test in the engine's own `*.test.ts`, minimal change in the engine, no UI change unless a new violation code is added (Task 2). Domain stays free of React (per CLAUDE.md layering).

**Tech Stack:** TypeScript strict, Zod v4 (types via `z.infer`), Vitest.

**Spec:** `/Users/fjacquet/.claude/plans/lively-orbiting-aho-of-ff43e5d1-3ab0-4aca-af6e-4a5cd5c1f07f.md` (findings list; item numbers below refer to it).

## Global Constraints

- No `any`; types inferred from Zod schemas.
- Violations are typed discriminated unions in `src/domain/schemas/bom.ts`, `fc-bom.ts`, `three-tier-bom.ts`, never strings.
- Engines stay pure; every BOM output keeps `oversubscription` fields.
- Fixes that change values pinned by existing tests are spec changes: update the test in a separate commit and say so in the message.
- Verify after every task: `npx vitest run` and `npx tsc --noEmit` green.
- Out of scope (decided intended by ADR): 3U overhead (ADR-0014), brownfield toggles UI-only (ADR-0019), spine formula (ADR-0011), hardcoded spine in exports (enum has one value).

## Review Focus

- 1 server per rack, 1 rack: ratio and violations finite.
- `portsPerServerFrontend` 8 with 48 servers: must raise a downlink saturation violation, not silently pass.
- `activeUplinksPerLeaf` greater than spine count: ratio must match cables drawn.
- FC single-switch fabric: no saturation, no ISL violation.
- FC multi-switch fabric sized by the engine: no "model too small" violation.

---

### Task 1: Invariant sweep (throwaway) confirms items 2 and 3

**Files:**
- Use: `src/domain/engine/sweep.tmp.test.ts` (already written, untracked)

**Interfaces:**
- Consumes: `calculateBOM(input: SizingInput): NetworkBOM`
- Produces: console list of broken invariants; file is deleted at end of Task 5.

- [ ] **Step 1: Run `npx vitest run src/domain/engine/sweep.tmp.test.ts`**
  Expected: prints `item2 ...` and `item3 ...` lines (default config 3 racks x 16 servers, 4 uplinks, 2 spines already trips item3). No `NaN` lines.
- [ ] **Step 2: If a line is missing, mark that item "not reproduced" in the spec file and skip its task.**

### Task 2: Leaf-spine oversubscription matches cables (item 3)

**Files:**
- Modify: `src/domain/engine/sizing.ts:85-112`
- Test: `src/domain/engine/sizing.test.ts`

**Interfaces:**
- Produces: `NetworkBOM.oversubscriptionRatio` computed from `linksPerLeaf`.

- [ ] **Step 1: Failing test** `oversubscription uses links actually cabled per leaf`: input default (16 servers/rack, 25G, S5248F leaf, `activeUplinksPerLeaf: 4`, 3 racks so 2 spines). Assert `bom.leafSpineCables / bom.leafSwitches === 2` and `bom.oversubscriptionRatio === (16 * 25) / (2 * 100)` (= 2).
- [ ] **Step 2: Run it; expect FAIL (ratio 1).**
- [ ] **Step 3: In `sizing.ts` compute `uplinkBandwidth = linksPerLeaf * (LEAF.uplinkSpeedGbE ?? 0)`.** Decided: ratio stays a required BOM field (CLAUDE.md) and follows the cables actually drawn. No multi-link-per-spine option.
- [ ] **Step 4: `npx vitest run src/domain/engine` ; update pinned old values in a separate commit if any fail.**
- [ ] **Step 5: Commit `fix(engine): oversubscription uses cabled uplinks`.**

### Task 3: Leaf/access downlink saturation violation (item 2)

**Files:**
- Modify: `src/domain/schemas/bom.ts` (add `LEAF_PORT_SATURATION` to the `ConstraintViolation` union with `required: number`, `available: number`), `src/domain/schemas/three-tier-bom.ts` (same, code `ACCESS_PORT_SATURATION`), `src/domain/engine/sizing.ts`, `src/domain/engine/three-tier-sizing.ts`
- Modify (exhaustive-switch fallout, found by `tsc`): `src/features/sizing/BOMPanel.tsx`, `src/features/export/exportCsv.ts`, `src/features/export/pdf/ViolationsPage.tsx` and their three-tier/converged equivalents; i18n keys in all 4 locales (FR, EN, DE, IT).
- Test: `sizing.test.ts`, `three-tier-sizing.test.ts`

**Interfaces:**
- Produces: violation `{ code: 'LEAF_PORT_SATURATION', required, available }` fired when `Math.ceil(maxServersPerRack * portsPerServerFrontend / 2) > LEAF.downlinkPorts`.

- [ ] **Step 1: Failing tests:** S5212F-ON (12 downlink), one rack of 20 servers, 2 frontend ports: violation present with `required: 20, available: 12`. Same config on S5248F-ON (48): no such violation. Three-tier equivalent with `ACCESS_PORT_SATURATION`.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Add schema members, engine checks, then fix every `tsc` error by rendering the new code like `OOB_PORT_SATURATION` is rendered in the same file.** Delegate i18n key check to the `i18n-checker` agent.
- [ ] **Step 4: `npx tsc --noEmit` and `npx vitest run` green.**
- [ ] **Step 5: Commit `feat(engine): downlink port saturation violation`.**

### Task 4: FC violation correctness (items 4, 5)

**Files:**
- Modify: `src/domain/engine/fc-sizing.ts:190-209`
- Test: `src/domain/engine/fc-sizing.test.ts`

**Interfaces:**
- `FC_PORT_SATURATION` fires only when no scale-out can satisfy demand (device ports per switch is 0 after ISL reservation, i.e. `fullEffectivePorts <= effectiveIslPerSwitchPass2`), not whenever `fabricSwitchCount > 1`.
- `FC_ISL_UNDERPROVISIONED` compares `Math.floor(effectiveIslPerSwitch * fabricSwitchCount / 2)` (ISLs supplied) with `islCount`.

- [ ] **Step 1: Failing tests:** (a) 200 host ports on G620 yields `fabricASwitches > 1` and NO `FC_PORT_SATURATION`; (b) same input with `islPortsPerSwitch` 2 and required ISLs above supplied yields `FC_ISL_UNDERPROVISIONED` with `islsAvailable` equal to the fabric total; (c) single-switch fabric yields neither.
- [ ] **Step 2: Run; expect FAIL on (a) and (b).**
- [ ] **Step 3: Implement the two conditions above.** Check `FCBOMPanel` text still reads correctly for the new `islsAvailable` unit.
- [ ] **Step 4: Run full suite; fix pinned old expectations in a separate commit.**
- [ ] **Step 5: Commit `fix(fc): saturation and ISL violations`.**

### Task 5: FC POD licenses per switch (item 6) and cleanup

**Files:**
- Modify: `src/domain/engine/fc-sizing.ts:125-147`
- Test: `fc-sizing.test.ts`
- Delete: `src/domain/engine/sweep.tmp.test.ts`

**Interfaces:**
- `podLicensesRequired` computed from `ceil(totalDemand / fabricSwitchCount) + islPerSwitch` per-switch ports via `computeEffectivePorts`, times switches x 2 fabrics.

- [ ] **Step 1: Failing test:** 100 demand ports on G620 (base 24, 64 total, POD unit from catalog) with 2 switches: expected licenses equal per-switch need (about 50+ISL ports each) not licenses for 64 each. Pin the exact number from `computeEffectivePorts` by hand-calculation in the test comment.
- [ ] **Step 2: Run; expect FAIL.** If the current value is already correct, mark item 6 "not a bug" and skip Step 3.
- [ ] **Step 3: Implement per-switch demand then call `computeEffectivePorts`.**
- [ ] **Step 4: Full suite + `tsc` green; delete `sweep.tmp.test.ts`.**
- [ ] **Step 5: Commit `fix(fc): POD licenses per switch`.**

### Task 6: Converged rack overhead includes FC devices (item 1)

**Files:**
- Modify: `src/domain/engine/converged-sizing.ts:126-158`
- Test: `src/domain/engine/converged-sizing.test.ts`

**Interfaces:**
- Consumes: `calculateBOM`, `calculateThreeTierBOM`, `calculateFCBOM` outputs; `FC_SWITCH_CATALOG[...]` U-height field (read the catalog first; if no U-height field, add it to `FCSwitchSpec` with datasheet values via Perplexity).
- Produces: extra `RACK_CAPACITY_EXCEEDED` violations when per-rack used U (existing overhead + FC switches placed in server racks + servers x `serverUHeight`) exceeds `rackSize`.
- Decided by user: FC switch placement. Exactly 1 rack: FC switches (both fabrics, `fabricASwitches + fabricBSwitches`) sit in that rack and add their U-height to its overhead. 2+ racks: FC switches go outside the server racks, in the network rack(s): they add to the converged network device count, no server-rack overhead.
- Produces: converged result exposes the combined network rack count (add field `networkRacks: number` to `ConvergedBOM` in `src/domain/schemas/converged-bom.ts`) = `ceil((topology network devices + FC switches) / rackSizeU)`, assuming 1U per device unless the catalog gives a height. Consumers of `ethernetBom.networkRacks`/`threeTierBom.networkRacks` in converged views switch to this field (`tsc` lists them).

- [ ] **Step 1: Failing tests:** (a) 1 rack of 38 servers at 1U in 42U (Ethernet alone = 41U), FC enabled: expect `RACK_CAPACITY_EXCEEDED` for rack 1. (b) 3 racks of 38 servers, FC enabled: no `RACK_CAPACITY_EXCEEDED` from FC, and `networkRacks` counts FC switches (e.g. spines + FC switches over the rack size gives 2).
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement the post-composition logic in `calculateConvergedBOM`; no change to the child engines.**
- [ ] **Step 4: Full suite + `tsc`.**
- [ ] **Step 5: Commit `fix(converged): count FC devices in rack capacity`.**

---

## Deferred (need user decision or datasheet check, no task yet)

Items 7 (optics speed), 8 (DAC uplink speed), 9 (OOB backend ports), 10 (oversubscription frontend ports), 11 (odd HBA), 14-17 (cleanups), 21 (catalog vs datasheets). Items 12, 13, 18-20 resolved as intended/low risk (ADRs, store merge spreads defaults, CSV holds only enums and numbers).

## Self-review

- Spec coverage: items 1-6 have tasks; 7-11 deferred explicitly; rest resolved.
- Type consistency: new codes `LEAF_PORT_SATURATION`/`ACCESS_PORT_SATURATION` used only in Task 3.
- Risk: Task 3 touches many UI files (exhaustive switches); Task 4 changes violation semantics visible to users.
