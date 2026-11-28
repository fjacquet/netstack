# Engine Logic Fixes, Part 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the parked export defect and the deferred engine items 7-9 from part 1.

**Architecture:** Same as part 1: pure engines in `src/domain/engine/`, each fix test-first. Converged export fix is confined to `src/features/export/convergedViolations.ts` and its callers.

**Tech Stack:** TypeScript strict, Zod v4, Vitest.

**Spec:** `/Users/fjacquet/Projects/netstack/docs/superpowers/plans/2026-11-28-engine-logic-fixes.md` (items 7, 8, 9 of the findings list; Ruling 8 of the part-1 ledger).

## Global Constraints

- No `any`; types from Zod; engines pure.
- Pinned-value changes are spec changes: separate commit saying so.
- `npx vitest run` and `npx tsc --noEmit` green after every task.
- Out of scope: oversubscription vs `portsPerServerFrontend` (item 10: needs a domain decision), odd HBA counts (item 11), elevation-tab FC drawing in 1-rack designs, catalog vs datasheets.

## Review Focus

- 1-rack converged FC overflow: exports show exactly one rack-1 line.
- `portsPerServerBackend` 8 with 48 servers: OOB switch count and saturation reflect 384+2 ports.
- DAC with 25G servers and 100G uplinks: advisory uses the stricter (100G) limit.
- Fiber optics with a leaf model whose speeds are not 25G/100G: counts are not silently wrong.

---

### Task 7: Converged exports show one rack-1 line (parked Ruling 8)

**Files:**
- Modify: `src/features/export/convergedViolations.ts` (the `convergedOnlyViolations` filter, currently exact `JSON.stringify` match), converged PDF and CSV callers (`ConvergedNetStackDocument.tsx`, `exportConvergedCsv.ts`)
- Test: existing tests beside those files

**Interfaces:**
- Produces: a converged entry supersedes any child entry with the same `code` and `rackNumber`; exports render child violations minus superseded ones, plus converged-only ones.

- [ ] **Step 1: Failing test:** 1 rack, FC overflow, Ethernet child already reporting rack 1 (child usedU 48, converged usedU 50): converged CSV rows and PDF element tree contain `50` for rack 1 and no `48` rack-1 line.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Key by `code:rackNumber` for `RACK_CAPACITY_EXCEEDED`; filter superseded entries out of the child violation lists passed to the child pages/CSV builders.**
- [ ] **Step 4: Full suite + `tsc`; commit `fix(export): converged rack violation supersedes child entry`.**

### Task 8: OOB ports include backend ports per server (item 9)

**Files:**
- Modify: `src/domain/engine/sizing.ts` (~line 67), `src/domain/engine/three-tier-sizing.ts` (~line 93)
- Test: `sizing.test.ts`, `three-tier-sizing.test.ts`

**Interfaces:**
- `oobPortsRequired = maxServersPerRack * portsPerServerBackend + 2` (2 = the two ToR switch management ports); `OOB_PORT_SATURATION` payload unchanged.

- [ ] **Step 1: Failing tests (both engines):** 1 rack, 48 servers, `portsPerServerBackend: 2` gives `oobSwitches === 3` (98 ports / 48 per switch, ceil) and an `OOB_PORT_SATURATION` with `required: 98, available: 48`. Default backend 1 case unchanged.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement in both engines.**
- [ ] **Step 4: Full suite + `tsc`; update pinned old values in a separate spec-change commit; commit `fix(engine): OOB sizing counts backend ports per server`.**

### Task 9: DAC advisory uses the stricter link speed (item 8)

**Files:**
- Modify: `src/domain/engine/sizing.ts` (~line 144), `src/domain/engine/three-tier-sizing.ts` (~line 182)
- Test: both engine test files

**Interfaces:**
- `dacLimit = min(CABLE_CATALOG.DAC.maxDistanceBySpeed[serverSpeed], ...[uplinkSpeed])` where `serverSpeed` comes from `connectivityType` and `uplinkSpeed` from the leaf/access `uplinkSpeedGbE` (fallback to `downlinkSpeedGbE` for symmetric models); keys limited to speeds the catalog defines.

- [ ] **Step 1: Failing test:** 25G servers with 100G uplinks, DAC, racks far enough that distance exceeds the 100G limit but not the 25G limit: expects `DAC_DISTANCE_ADVISORY` with `dacLimitM` equal to the 100G limit. Read the catalog for exact numbers.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement the min in both engines; reuse for the `PATCH_PANEL_RECOMMENDED` advisory `dacLimitM`.**
- [ ] **Step 4: Full suite + `tsc`; commit `fix(engine): DAC advisory uses stricter link speed`.**

### Task 10: Optics counts follow link speeds in leaf-spine (item 7)

**Files:**
- Modify: `src/domain/engine/sizing.ts` (~lines 93-98), `src/domain/engine/three-tier-sizing.ts` (~lines 128-136)
- Test: both engine test files

**Interfaces:**
- Leaf-spine: `sfp28Count` only when `LEAF.downlinkSpeedGbE === 25`, `qsfp28Count` only when `LEAF.uplinkSpeedGbE === 100`, mirroring three-tier. Three-tier: add counts for any boundary speed the catalog models can produce, or add a typed advisory when a fiber link speed has no optic field in the BOM (decide from the catalog speeds; if every catalog combination is already covered, record that in the report and change nothing).

- [ ] **Step 1: Enumerate (in the report) every catalog leaf/access/aggr/core speed combination and which optic field covers it.**
- [ ] **Step 2: Failing test for each uncovered combination found (exact expected counts).**
- [ ] **Step 3: Implement; if nothing is uncovered, only the leaf-spine speed gating changes.**
- [ ] **Step 4: Full suite + `tsc`; commit `fix(engine): optics follow link speeds`.**

---

## Self-review

- Spec coverage: Task 7 = Ruling 8; Tasks 8-10 = items 9, 8, 7. Items 10, 11 and the elevation tab are explicitly out of scope.
- Risk: Task 8 changes OOB switch counts for any design with backend ports above 1, so pinned tests may move.
