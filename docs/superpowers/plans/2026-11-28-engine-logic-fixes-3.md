# Engine Logic Fixes, Part 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the remaining deferred findings 10, 11, 15, 17 from part 1's findings list, without stopping for questions.

**Architecture:** Same as parts 1-2: pure engines in `src/domain/engine/`, test-first, spec changes in separate commits.

**Tech Stack:** TypeScript strict, Zod v4, Vitest.

**Spec:** `/Users/fjacquet/Projects/netstack/docs/superpowers/plans/2026-11-28-engine-logic-fixes.md` (findings 10, 11, 15, 17) and `~/.claude/plans/lively-orbiting-aho-of-ff43e5d1-3ab0-4aca-af6e-4a5cd5c1f07f.md`.

## Global Constraints

- No `any`; types from Zod; engines pure.
- Pinned-value changes are spec changes: separate commit saying so.
- `npx vitest run` and `npx tsc --noEmit` green after every task.
- Decisions taken by the controller (user said "go, we are stopping too much"): servers are dual-homed, so per-switch frontend load = `ceil(maxServersPerRack * portsPerServerFrontend / 2)` ports (same assumption as `LEAF_PORT_SATURATION`); odd HBA ports are sized with `ceil`, fabric B mirrors fabric A.
- Out of scope: finding 14 (connectivityType vs leaf speed; needs a new violation + UI), 16 (near-unreachable capacity violations kept as defensive guards), OOB rack-space follow-up, elevation-tab FC drawing.

## Review Focus

- `portsPerServerFrontend` 4 with 48 servers: ratio reflects 96 ports per switch, not 48.
- `portsPerServerFrontend` 1: ratio unchanged from today? (ceil(48*1/2)=24 ports per switch, so it halves; flag this in the report and confirm the value against the dual-homed assumption).
- HBA 3 ports with 10 servers: 2 host ports per fabric per server.
- No behavior change from the cleanup task.

---

### Task 11: Remove dead code (finding 17)

**Files:**
- Modify: `src/domain/engine/three-tier-sizing.ts` (~line 75 ternary with identical branches), `src/domain/engine/sizing.ts` (`switchOverheadU(_positioning)` unused parameter, ~line 117)
- Test: existing engine tests must pass unchanged.

**Interfaces:**
- No behavior change. `switchOverheadU` may become a constant or a zero-parameter function; callers in `sizing.ts` only (grep first).

- [ ] **Step 1: Simplify both; run `npx vitest run src/domain/engine` unchanged green.**
- [ ] **Step 2: Full suite + `tsc`; commit `refactor(engine): drop dead ternary and unused parameter`.**

### Task 12: Oversubscription uses per-switch frontend load (finding 10)

**Files:**
- Modify: `src/domain/engine/sizing.ts` (ratio ~lines 104-112), `src/domain/engine/three-tier-sizing.ts` (access ratio ~lines 112-119)
- Test: `sizing.test.ts`, `three-tier-sizing.test.ts`

**Interfaces:**
- Leaf-spine: `oversubscriptionRatio = (ceil(maxServersPerRack * portsPerServerFrontend / 2) * LEAF.downlinkSpeedGbE) / uplinkBandwidth`. Three-tier: `accessToAggrOversubscription` the same with `ACCESS`.

- [ ] **Step 1: Failing tests:** default-like input with `portsPerServerFrontend: 4`, 48 servers, 25G leaf, 2 spines (links per leaf 2, uplink 200G): ratio `(96*25)/200 = 12`. Same for three-tier with its uplink bandwidth.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement in both engines.**
- [ ] **Step 4: Full suite + `tsc`; update pinned values (frontend 1 cases halve: e.g. 6.0 becomes 3.0) in a separate spec-change commit; commit `fix(engine): oversubscription uses per-switch frontend ports`.**

### Task 13: Aggregation-to-core ratio measures real load (finding 15)

**Files:**
- Modify: `src/domain/engine/three-tier-sizing.ts` (~lines 121-126)
- Test: `three-tier-sizing.test.ts`

**Interfaces:**
- `aggrToCoreOversubscription = (totalAccessUplinks / aggregationSwitches * accessUplinkSpeed) / aggrUplinkBandwidth`, i.e. downlink load actually cabled per aggregation switch over its uplink capacity (not unused port capacity).

- [ ] **Step 1: Failing test:** default three-tier input; assert the new exact value computed by hand in a comment.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Full suite + `tsc`; spec-change commit for pinned values; commit `fix(engine): aggregation oversubscription uses cabled load`.**

### Task 14: Odd HBA ports sized with ceil (finding 11)

**Files:**
- Modify: `src/domain/engine/fc-sizing.ts` (~line 118)
- Test: `fc-sizing.test.ts`

**Interfaces:**
- `hostPortsPerFabric = totalServers * Math.ceil(input.hbaPortsPerServer / 2)`; comment explains fabric B mirrors fabric A (dual-fabric invariant).

- [ ] **Step 1: Failing test:** 10 servers, `hbaPortsPerServer: 3`: `hostPortsPerFabric === 20`; even HBA cases unchanged.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement; fix the stale comment above it.**
- [ ] **Step 4: Full suite + `tsc`; commit `fix(fc): size odd HBA ports with ceil`.**

---

## Self-review

- Spec coverage: Tasks 11-14 = findings 17, 10, 15, 11. Findings 14 and 16 ruled out of scope above.
- Risk: Tasks 12 and 13 change visible oversubscription numbers and the BOMPanel threshold colouring; release notes needed.
