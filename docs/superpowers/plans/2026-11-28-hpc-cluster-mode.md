# HPC Cluster Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a 4th mode, "HPC Cluster". It sizes an InfiniBand or Ethernet fat-tree compute fabric (plus an optional storage fabric), with phased purchasing, and composes the existing Ethernet engine for the frontend and OOB networks.

**Architecture:**
- A new pure domain (`src/domain/catalog/hpc*.ts`, `src/domain/schemas/hpc-*.ts`, `src/domain/engine/hpc/`) built from small composable functions: fat-tree design, phase counts, cabling, reach.
- `calculateHPCBOM()` composes them and calls the untouched `calculateBOM()` for the frontend and OOB.
- Persisted input store and derived result store, as in Converged mode.
- UI reuses existing canvases, rack builders and export helpers.

**Tech Stack:** TypeScript strict, Zod v4, Zustand v5, React 19, @xyflow/react, @react-pdf/renderer, react-i18next, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-hpc-cluster-mode-design.md` (decisions: ADR-0023…0026; references: `docs/reference/hpc-ai-hardware-catalog.md`, `docs/reference/connectors-optics-cables.md`).

## Global Constraints

- No `any`. Types come from Zod via `z.infer<>`. Catalog specs stay TS interfaces, the existing catalog pattern.
- Domain is pure: no React, no mutation, no classes. Use small exported functions, `map`/`reduce`, and `readonly` inputs.
- Errors are typed discriminated unions (`code` literal), never strings. Advisories (amber) are kept apart from violations (red), as in `AdvisorySchema`.
- TDD red then green for every domain function (ADR-0016).
- Do not modify `calculateBOM`, `calculateThreeTierBOM`, `calculateFCBOM` or `calculateConvergedBOM` (ADR-0024).
- Field naming: the existing `portsPerServerBackend` means OOB. HPC fields use `nicsPerNode`, `oobPortsPerNode`, `portsPerNode`.
- Non-blocking 1:1 is the default (`blockingRatio: 1`). Minimum 2 spines in a 2-level fabric (ADR-0011).
- Catalog values come from `docs/reference/hpc-ai-hardware-catalog.md`. `verified: true` is allowed only for ✅ rows.
- Excluded models (no spec sheet, or a non-standard radix): Z9964F/FL-ON, SN6810, SN6800, Q3450-LD, and Q3200-RA (2 independent 36-port switches in one chassis).
- Power budget, AI rail grouping, dual planes and fiber/MPO splitter optics are out of scope. Copper fan-out cables (twin-port to 2×) are in scope.
- i18n: every new key exists in `en`, `fr`, `de` and `it`.
- Commits: conventional prefixes (`feat(hpc)`, `test(hpc)`, `docs(hpc)`). Each commit ends with the lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV` (pass them as extra `-m` arguments).
- Never squash.

## Review Focus

1. **Nothing to order** (`quoteNodes = 0`, or `deployedNodes = targetNodes`). The BOM shows zero to-order quantities, `frontendBom` is `null`, and nothing crashes. Test in Task 6.
2. **Exactly at the 2-level capacity.** 2,048 endpoints on QM9700 stays at 2 levels, and 2,049 becomes 3 levels. Test in Task 2.
3. **Uplink count with no fitting divisor**, e.g. 2:1 blocking gives `up = 22`, or a spine count above `up`. The spine count stays a divisor of `up`, and above capacity the result is `null` (capacity violation), never `NaN`. Tests in Tasks 2 and 6.
4. **Old or partial persisted state** (missing `storage` or `compute.forceUfm`). The store merges nested defaults without throwing. Test in Task 7.
5. **Fabric technology switched** while the leaf is still `QM9700` (InfiniBand) and the technology is set to Ethernet. The engine returns `HPC_SWITCH_TECH_MISMATCH` and the UI select only lists models of the chosen technology. Tests in Tasks 6 and 8.

---

### Task 1: HPC hardware catalog

**Files:**
- Create: `src/domain/catalog/hpc-types.ts`
- Create: `src/domain/catalog/hpc.ts`
- Modify: `src/domain/catalog/loader.ts` (extract `mergeValidated`), `src/domain/schemas/catalog.ts` (add `HPCSwitchSpecSchema`)
- Test: `src/domain/catalog/hpc.test.ts`, existing `src/domain/catalog/loader.test.ts` (must stay green)

**Interfaces:**
- Produces:
  - `type FabricTech = 'infiniband' | 'ethernet'`
  - `type LinkSpeedGbps = 400 | 800`
  - `type LaneGbps = 50 | 100 | 200`
  - `type CableMedium = 'dac' | 'active-copper' | 'aoc' | 'optics'`
  - `interface HPCSwitchSpec { modelId: string; vendor: 'nvidia' | 'dell'; tech: FabricTech; cages: number; portsPerCage: Partial<Record<LinkSpeedGbps, number>>; laneGbps: LaneGbps; uHeight: number; internalSmMaxNodes?: number; verified: boolean; sourceUrl: string }`
  - `interface HPCNicSpec { modelId: string; cages: number; modes: Record<FabricTech, { speedGbps: LinkSpeedGbps; linksPerCage: number }>; verified: boolean; sourceUrl: string }`
  - `HPC_SWITCH_MODEL_IDS` and `HPC_NIC_MODEL_IDS` (readonly tuples, for `z.enum`)
  - `HPC_SWITCH_CATALOG: Record<HPCSwitchModelId, HPCSwitchSpec>`
  - `HPC_NIC_CATALOG: Record<HPCNicModelId, HPCNicSpec>`
  - `HPC_REACH_M: Record<LaneGbps, Record<CableMedium, number>>`
  - `logicalPorts(spec: HPCSwitchSpec, speed: LinkSpeedGbps): number` (0 if the speed is unsupported)
  - `HPCSwitchSpecSchema` (Zod, in `src/domain/schemas/catalog.ts` next to `SwitchSpecSchema`), the runtime validator for overrides
  - `mergeValidated<T>(base: Record<string, T>, overrideJson: string | undefined, schema: z.ZodType<T>): Record<string, T>`, in `src/domain/catalog/loader.ts`. This is the generic body of today's `mergeCatalog`. `mergeCatalog(base, json)` becomes `mergeValidated(base, json, SwitchSpecSchema)`, with unchanged behavior; the existing `loader.test.ts` must stay green.
  - `mergeHPCSwitchCatalog(overrideJson?: string): Record<string, HPCSwitchSpec>`, equal to `mergeValidated(HPC_SWITCH_CATALOG, overrideJson, HPCSwitchSpecSchema)` (ADR-0012 parity; as with Ethernet today, no UI wiring)

- [ ] **Step 1: Write the failing tests**

```ts
describe('HPC catalog', () => {
  it('QM9700 exposes 64 logical NDR ports over 32 twin-port cages', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['QM9700'], 400)).toBe(64)
    expect(HPC_SWITCH_CATALOG['QM9700'].internalSmMaxNodes).toBe(2000)
  })
  it('Q3400-RA exposes 144 XDR ports, no internal SM', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['Q3400-RA'], 800)).toBe(144)
    expect(HPC_SWITCH_CATALOG['Q3400-RA'].internalSmMaxNodes).toBeUndefined()
  })
  it('SN5600 and Z9864F-ON give 64 ports at 800G and 128 at 400G', () => {
    for (const id of ['SN5600', 'Z9864F-ON'] as const) {
      expect(logicalPorts(HPC_SWITCH_CATALOG[id], 800)).toBe(64)
      expect(logicalPorts(HPC_SWITCH_CATALOG[id], 400)).toBe(128)
    }
  })
  it('unsupported speed gives 0 ports', () => {
    expect(logicalPorts(HPC_SWITCH_CATALOG['QM9700'], 800)).toBe(0)
  })
  it('ConnectX-8 is 1x800G in InfiniBand and 2x400G in Ethernet on one cage', () => {
    const cx8 = HPC_NIC_CATALOG['CX8-C8180']
    expect(cx8.cages).toBe(1)
    expect(cx8.modes.infiniband).toEqual({ speedGbps: 800, linksPerCage: 1 })
    expect(cx8.modes.ethernet).toEqual({ speedGbps: 400, linksPerCage: 2 })
  })
  it('XDR copper reach: passive 0.7 m, active 3 m', () => {
    expect(HPC_REACH_M[200].dac).toBe(0.7)
    expect(HPC_REACH_M[200]['active-copper']).toBe(3)
  })
  it('JSON override adds a validated HPC switch and rejects a bad one', () => {
  const json = JSON.stringify({ X1: { ...HPC_SWITCH_CATALOG['QM9700'], modelId: 'X1' } })
  expect(mergeHPCSwitchCatalog(json)['X1'].cages).toBe(32)
  expect(() => mergeHPCSwitchCatalog(JSON.stringify({ X2: { modelId: 'X2' } }))).toThrow()
})
it('every entry has a source URL', () => {
    ;[...Object.values(HPC_SWITCH_CATALOG), ...Object.values(HPC_NIC_CATALOG)]
      .forEach((s) => expect(s.sourceUrl).toMatch(/^https:\/\//))
  })
})
```

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/catalog/hpc.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 3: Write the types and catalog data**
  Switches:

  | Model | Tech | Cages | Ports per cage | Lane | U | SM | Verified |
  |---|---|---|---|---|---|---|---|
  | QM9700 | IB | 32 | `{400: 2}` | 100 | 1 | 2000 | ✅ |
  | QM9790 | IB | 32 | `{400: 2}` | 100 | 1 | — | ✅ |
  | Q3400-RA | IB | 72 | `{800: 2}` | 200 | 4 | — | ✅ |
  | SN5600 | eth | 64 | `{800: 1, 400: 2}` | 100 | 2 | — | ✅ |
  | SN5610 | eth | 64 | `{800: 1, 400: 2}` | 100 | 2 | — | ✅ |
  | Z9864F-ON | eth | 64 | `{800: 1, 400: 2}` | 100 | 2 | — | ✅ |
  | Z9432F-ON | eth | 32 | `{400: 1}` | 50 | 1 | — | `false` |

  NICs:
  - `CX7-OSFP` (MCX75310): 1 cage; IB `{400, 1}`, eth `{400, 1}`, ✅.
  - `CX8-C8180`: as in the test above, ✅.

  Reach in metres (from `connectors-optics-cables.md`):
  - lane 50: `dac 3`, `active-copper 5`, `aoc 30`, `optics 500`
  - lane 100: `dac 2`, `active-copper 5`, `aoc 30`, `optics 500`
  - lane 200: `dac 0.7`, `active-copper 3`, `aoc 30` (add the comment `// unverified (reference ⚠️)`), `optics 500`

  Each entry gets a `sourceUrl` from the reference doc. Build the IDs as `as const` tuples and derive the catalogs with `satisfies`.

- [ ] **Step 4: Run the tests and check they pass**
  Run: `npx vitest run src/domain/catalog`. Expected: PASS (new and existing loader tests).

- [ ] **Step 5: Commit**
  `git add src/domain/catalog src/domain/schemas/catalog.ts && git commit -m "feat(hpc): add Dell + NVIDIA HPC switch, NIC and reach catalog" -m "<attribution lines>"`

---

### Task 2: Fat-tree design functions + ADR-0027

**Files:**
- Create: `src/domain/engine/hpc/fat-tree.ts`
- Test: `src/domain/engine/hpc/fat-tree.test.ts`
- Create: `docs/adr/0027-hpc-fat-tree-sizing-rules.md`

**Interfaces:**
- Produces:
  - `interface FatTreeParams { leafRadix: number; spineRadix: number; blockingRatio: number }`
  - `interface FatTreeDesign { levels: 2 | 3; down: number; up: number; leafs: number; aggregations: number; spines: number; spinesBeforeRounding: number; leafsPerPod: number; maxEndpoints: number }` (`leafsPerPod = 0` when 2 levels; `spinesBeforeRounding` = top-tier count before divisor rounding, for the rounding advisory)
  - `splitLeafPorts(leafRadix: number, blockingRatio: number): { down: number; up: number }`, with `down = floor(k·b/(b+1))` and `up = k − down`
  - `nextDivisorAtLeast(n: number, min: number): number | undefined` (smallest `d` with `d` dividing `n` and `d ≥ min`; `undefined` if `min > n`)
  - `upperTierCount(lowerCount: number, uplinksPerLower: number, upperRadix: number, min = 1): number | undefined`, equal to `nextDivisorAtLeast(uplinksPerLower, max(min, ceil(lowerCount·uplinksPerLower/upperRadix)))`. The minimum is applied **before** rounding, so the result always divides the uplinks.
  - `twoLevelCapacity(p: FatTreeParams): number`, equal to `spineRadix·down`
  - `threeLevelCapacity(p: FatTreeParams): number`, equal to `spineRadix·floor(spineRadix/2)·down`
  - `designFatTree(endpoints: number, p: FatTreeParams): FatTreeDesign | null` (`null` above the 3-level capacity)

3-level construction, which is the rule ADR-0027 records:
- `leafsPerPod = floor(spineRadix/2)` and `aggUp = spineRadix − leafsPerPod`.
- `pods = ceil(leafs/leafsPerPod)` and `aggregations = pods·up` (one aggregation switch per pod per "plane").
- `spines = up · upperTierCount(pods, aggUp, spineRadix)`.
- Blocking applies at the leaf tier only.

- [ ] **Step 1: Write the failing tests**

```ts
const QM = { leafRadix: 64, spineRadix: 64, blockingRatio: 1 }
it('splits 64 ports 32/32 at 1:1 and 42/22 at 2:1', () => {
  expect(splitLeafPorts(64, 1)).toEqual({ down: 32, up: 32 })
  expect(splitLeafPorts(64, 2)).toEqual({ down: 42, up: 22 })
})
it('nextDivisorAtLeast', () => {
  expect(nextDivisorAtLeast(32, 3)).toBe(4)
  expect(nextDivisorAtLeast(22, 9)).toBe(11)
  expect(nextDivisorAtLeast(32, 33)).toBeUndefined()
})
it('reference fixture: 1024 nodes on QM9700 is 2 levels, 32 leafs, 16 spines', () => {
  expect(designFatTree(1024, QM)).toMatchObject({ levels: 2, leafs: 32, spines: 16, aggregations: 0 })
})
it('rounds spines up to a divisor of the uplinks (5 leafs -> 4, not 3)', () => {
  expect(designFatTree(5 * 32, QM)?.spines).toBe(4)
})
it('never fewer than 2 spines', () => {
  expect(designFatTree(10, QM)?.spines).toBe(2)
})
it('minimum applied before rounding: Z9432F 400G at 2:1 (up = 11) gives 11 spines, never 2', () => {
  const z = { leafRadix: 32, spineRadix: 32, blockingRatio: 2 } // down 21, up 11
  expect(designFatTree(21, z)).toMatchObject({ up: 11, spines: 11, spinesBeforeRounding: 2 })
})
it('2048 endpoints stays 2 levels, 2049 goes to 3', () => {
  expect(designFatTree(2048, QM)?.levels).toBe(2)
  expect(designFatTree(2049, QM)?.levels).toBe(3)
})
it('4096 endpoints on QM9700: 3 levels, 128 leafs, 128 aggregations, 64 spines', () => {
  expect(designFatTree(4096, QM)).toMatchObject({ levels: 3, leafs: 128, aggregations: 128, spines: 64, leafsPerPod: 32 })
})
it('2:1 blocking, 1024 endpoints: 25 leafs, 11 spines', () => {
  expect(designFatTree(1024, { ...QM, blockingRatio: 2 })).toMatchObject({ leafs: 25, spines: 11 })
})
it('capacities: k²/2 and k³/4 non-blocking; Q3400 2-level = 10368', () => {
  expect(twoLevelCapacity(QM)).toBe(2048)
  expect(threeLevelCapacity(QM)).toBe(65536)
  expect(twoLevelCapacity({ leafRadix: 144, spineRadix: 144, blockingRatio: 1 })).toBe(10368)
})
it('returns null above 3-level capacity', () => {
  expect(designFatTree(65537, QM)).toBeNull()
})
```

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/engine/hpc/fat-tree.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the functions listed in Interfaces**
  Only pure arithmetic is needed: pick 2 levels when `endpoints ≤ twoLevelCapacity`, otherwise 3 levels. In the 2-level case, `spines = upperTierCount(leafs, up, spineRadix, 2)`. **Never** wrap it in `max(2, …)` after rounding: that breaks the divisor rule.

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Write ADR-0027 (Accepted, 2026-11-28)**
  The context points to ADR-0024 and ADR-0025. The decision records:
  - the leaf port split formula;
  - divisor rounding, so every leaf has equal links to every spine;
  - min 2 spines, applied before rounding. When rounding inflates the count (e.g. a prime `up`), the engine keeps the balanced count and raises an advisory instead of silently changing the design;
  - 3-level planes/pods as above;
  - blocking at the leaf tier only.

  Also bump `docs/prd.md` to "ADR-0001 through ADR-0027".

- [ ] **Step 6: Commit**
  `feat(hpc): add radix-driven fat-tree design functions` (include the ADR and `prd.md`).

---

### Task 3: Phase counts (target / existing / to order)

**Files:**
- Create: `src/domain/engine/hpc/phases.ts`
- Test: `src/domain/engine/hpc/phases.test.ts`

**Interfaces:**
- Consumes: `FatTreeDesign`, `FatTreeParams`, `splitLeafPorts`, `upperTierCount` (Task 2).
- Produces:
  - `type SpinePolicy = 'day-one' | 'pro-rata'`
  - `interface SwitchCounts { leafs: number; aggregations: number; spines: number }`
  - `builtSwitches(endpoints: number, target: FatTreeDesign, p: FatTreeParams, policy: SpinePolicy): SwitchCounts` (returns zeros when `endpoints = 0`; the structure, 2 or 3 levels, follows `target.levels`; pro-rata uses `upperTierCount(..., 2)` in 2-level, same min-before-rounding rule)
  - `diffCounts<T extends Record<string, number>>(after: T, before: T): T` (field-wise `after − before`, generic and reused by Tasks 4 and 6)

- [ ] **Step 1: Write the failing tests**

```ts
const QM = { leafRadix: 64, spineRadix: 64, blockingRatio: 1 }
const target = designFatTree(1024, QM)!
it('reference fixture day-one: first 256 nodes buy 8 leafs and all 16 spines', () => {
  expect(builtSwitches(256, target, QM, 'day-one')).toEqual({ leafs: 8, aggregations: 0, spines: 16 })
})
it('reference fixture pro-rata: first 256 nodes buy 8 leafs and 4 spines', () => {
  expect(builtSwitches(256, target, QM, 'pro-rata')).toEqual({ leafs: 8, aggregations: 0, spines: 4 })
})
it('day-one second phase buys no spines', () => {
  const after = builtSwitches(512, target, QM, 'day-one')
  const before = builtSwitches(256, target, QM, 'day-one')
  expect(diffCounts(after, before)).toEqual({ leafs: 8, aggregations: 0, spines: 0 })
})
it('zero endpoints builds nothing', () => {
  expect(builtSwitches(0, target, QM, 'day-one')).toEqual({ leafs: 0, aggregations: 0, spines: 0 })
})
it('3-level target, pro-rata first pod: 32 leafs, 32 aggregations, 32 spines', () => {
  const t3 = designFatTree(4096, QM)!
  expect(builtSwitches(1024, t3, QM, 'pro-rata')).toEqual({ leafs: 32, aggregations: 32, spines: 32 })
})
```

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/engine/hpc/phases.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement `builtSwitches` and `diffCounts`**
  `diffCounts` is `Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v - before[k]]))`, typed to `T`.

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add phased build counts with spine policy`

---

### Task 4: Cabling, optics and reach

**Files:**
- Create: `src/domain/engine/hpc/cabling.ts`
- Test: `src/domain/engine/hpc/cabling.test.ts`

**Interfaces:**
- Consumes: `CableMedium`, `LaneGbps`, `HPC_REACH_M` (Task 1).
- Produces:
  - `type CablingTier = 'node-leaf' | 'leaf-upper' | 'aggregation-spine'`
  - `interface TierCounts { links: number; cables: number; switchTransceivers: number; nicTransceivers: number }`
  - `cagesUsed(links: number, switches: number, portsPerCage: number): number` (links spread evenly; per switch, `ceil(linksOnSwitch/portsPerCage)`, summed; 0 when `switches = 0`)
  - `nodeLeafCounts(a: { medium: CableMedium; links: number; nicCages: number; leafs: number; leafPortsPerCage: number }): TierCounts`
  - `switchTierCounts(a: { medium: CableMedium; links: number; lower: number; upper: number; portsPerCage: number }): TierCounts`
  - `reachExceeded(medium: CableMedium, lane: LaneGbps, distanceM: number): number | null` (returns the max reach when it is exceeded, otherwise `null`)

Rules (spec §5.3):
- **`optics`**: `cables = links`. Switch transceivers are the cages used on each switch end. NIC transceivers are `nicCages` (node tier only).
- **`dac`, `active-copper`**: no transceivers. `cables` is the cages used on the lower switch end: the leaf cages for node-leaf, the lower switch cages for switch tiers. One cable fans out a twin-port cage; this is sourced (MCA4J80 twin-port to 2×400G ACC, ✅).
- **`aoc`**: no transceivers, **one cable per link**. No sourced AOC fan-out SKU exists in the reference.

- [ ] **Step 1: Write the failing tests**

```ts
it('cagesUsed spreads links evenly with twin-port cages', () => {
  expect(cagesUsed(1024, 32, 2)).toBe(512)
  expect(cagesUsed(256, 16, 2)).toBe(128)
  expect(cagesUsed(5, 2, 2)).toBe(3) // 3 links -> 2 cages, 2 links -> 1 cage
  expect(cagesUsed(10, 0, 2)).toBe(0)
})
it('reference fixture optics, node-leaf: 1024 HCAs on 32 QM9700 leafs', () => {
  expect(nodeLeafCounts({ medium: 'optics', links: 1024, nicCages: 1024, leafs: 32, leafPortsPerCage: 2 }))
    .toEqual({ links: 1024, cables: 1024, switchTransceivers: 512, nicTransceivers: 1024 })
})
it('ConnectX-8 Ethernet: 2 links per NIC cage, one NIC optic per cage', () => {
  expect(nodeLeafCounts({ medium: 'optics', links: 512, nicCages: 256, leafs: 4, leafPortsPerCage: 2 }).nicTransceivers).toBe(256)
})
it('reference fixture optics, leaf-spine: 32 leafs x 32 up to 16 spines', () => {
  expect(switchTierCounts({ medium: 'optics', links: 1024, lower: 32, upper: 16, portsPerCage: 2 }))
    .toEqual({ links: 1024, cables: 1024, switchTransceivers: 1024, nicTransceivers: 0 })
})
it('copper has no transceivers and one cable per lower cage', () => {
  expect(switchTierCounts({ medium: 'active-copper', links: 1024, lower: 32, upper: 16, portsPerCage: 2 }))
    .toEqual({ links: 1024, cables: 512, switchTransceivers: 0, nicTransceivers: 0 })
})
it('AOC counts one cable per link, no transceivers', () => {
  expect(switchTierCounts({ medium: 'aoc', links: 1024, lower: 32, upper: 16, portsPerCage: 2 }))
    .toEqual({ links: 1024, cables: 1024, switchTransceivers: 0, nicTransceivers: 0 })
})
it('reach: 1 m passive DAC on XDR is exceeded, 3 m active copper is fine', () => {
  expect(reachExceeded('dac', 200, 1)).toBe(0.7)
  expect(reachExceeded('active-copper', 200, 3)).toBeNull()
})
```

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/engine/hpc/cabling.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the functions listed in Interfaces**

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add optics, cable and reach accounting`

---

### Task 5: Schemas, defaults and the app mode type

**Files:**
- Create: `src/domain/schemas/hpc-input.ts`
- Create: `src/domain/schemas/hpc-bom.ts`
- Create: `src/domain/schemas/mode.ts`
- Modify: `src/domain/schemas/defaults.ts` (add `DEFAULT_HPC_INPUT`)
- Modify: `src/domain/schemas/profile.ts` (`mode: AppModeSchema`)
- Test: `src/domain/schemas/hpc-schemas.test.ts`

**Interfaces:**
- Consumes: catalog ID tuples (Task 1); `SizingInputSchema.shape.*`, `NetworkBOMSchema`, `ConstraintViolationSchema`, `AdvisorySchema` (existing).
- Produces:
  - `AppModeSchema = z.enum(['ethernet', 'fc', 'converged', 'hpc'])`, `type AppMode`
  - `FabricInputSchema`, with fields:
    - `tech`: `'infiniband' | 'ethernet'`
    - `nicModel`
    - `nicsPerNode`: int 1–16
    - `leafModel`, `spineModel`
    - `blockingRatio`: 1–4, default 1
    - `nodeLeafMedium`, `switchMedium`: `CableMediumSchema`
    - `forceUfm`: default `false`
  - `HPCSizingInputSchema`, with fields:
    - `targetNodes`: int 1–100000
    - `quoteNodes`: int ≥ 0
    - `deployedNodes`: int ≥ 0, default 0
    - `spinePolicy`: default `'day-one'`
    - `compute`: `FabricInputSchema`
    - `storage`: `FabricInputSchema.nullable()`
    - `frontend`: `{ portsPerNode, oobPortsPerNode, connectivityType, cableType, leafModel, spineModel }`, reusing `SizingInputSchema.shape` entries (the shape fields named `portsPerServerFrontend`, `portsPerServerBackend`, `connectivityType`, `cableType`, `leafModel`, `spineModel`)
    - `nodesPerRack`: int 1–500
    - `rackSize`, `nodeUHeight`: reuse `SizingInputSchema.shape.rackSize` and `.serverUHeight`
    - `nodeLeafDistanceM`: default 3
    - `switchDistanceM`: default 15
  - `TierCablingSchema`: `{ tier, medium, links, cables, switchTransceivers, nicTransceivers }` (the zod twin of `TierCounts` + tier + medium)
  - `FabricCountsSchema`: `{ leafs, aggregations, spines, ufmAppliances, cabling: TierCablingSchema[] }`
  - `FabricBOMSchema`: `{ fabric: 'compute' | 'storage', tech, speedGbps, levels, down, up, oversubscriptionRatio, target, existing, toOrder }`
  - `HPCConstraintViolationSchema` (discriminated on `code`):
    - `HPC_NODE_COUNT_EXCEEDS_TARGET { targetNodes, deployedNodes, quoteNodes }`
    - `HPC_SWITCH_TECH_MISMATCH { fabric, modelId, tech }`
    - `HPC_SPEED_UNSUPPORTED { fabric, modelId, speedGbps }`
    - `HPC_FABRIC_CAPACITY_EXCEEDED { fabric, endpoints, maxEndpoints }`
  - `HPCAdvisorySchema`:
    - `HPC_RECABLING_REQUIRED { fabric, spinesThisPhase, targetSpines }`
    - `HPC_REACH_EXCEEDED { fabric, tier, medium, distanceM, maxReachM }`
    - `HPC_UNVERIFIED_CATALOG { modelId }`
    - `HPC_SPINE_ROUNDING { fabric, requiredSpines, roundedSpines, uplinksPerLeaf }`
  - `HPCBOMSchema`: `{ compute: FabricBOM | null, storage: FabricBOM | null, frontendBom: NetworkBOM | null, violations: (HPC | Ethernet)[], advisories: (HPC | Ethernet)[], input }`
  - `DEFAULT_HPC_INPUT`:
    - target 1024, quote 256, deployed 0, `day-one`
    - compute: `{ infiniband, CX7-OSFP, 1, QM9700, QM9700, 1, aoc, optics, false }`
    - storage `null`
    - frontend: `{ 1, 1, '25G', 'DAC', 'S5248F-ON', 'S5232F-ON' }`
    - `nodesPerRack: 32`, `42U`, `1U`, distances 3 and 15

- [ ] **Step 1: Write the failing tests**
  - `DEFAULT_HPC_INPUT` parses with `HPCSizingInputSchema`.
  - `nicsPerNode: 0` is rejected for `compute`.
  - `storage: null` is accepted.
  - `AppModeSchema` accepts `'hpc'`.
  - `ProfileSchema` accepts `mode: 'hpc'`.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/schemas/hpc-schemas.test.ts`. Expected: FAIL.

- [ ] **Step 3: Write the schemas and defaults listed in Interfaces**
  Header comment style follows `converged-input.ts`.

- [ ] **Step 4: Run the tests, then the full suite**
  Run: `npx vitest run src/domain/schemas` and `npx tsc --noEmit`. Expected: PASS with 0 type errors.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC input/BOM schemas, defaults and AppMode`

---

### Task 6: `calculateHPCBOM()` composition

**Files:**
- Create: `src/domain/engine/hpc-sizing.ts`
- Test: `src/domain/engine/hpc-sizing.test.ts`

**Interfaces:**
- Consumes: Tasks 1–5; `calculateBOM` and `DEFAULT_ETH_INPUT` (existing, unchanged).
- Produces:
  - `calculateHPCBOM(input: HPCSizingInput): HPCBOM`
  - `chunkRacks(nodes: number, perRack: number): RackConfig[]`, e.g. `chunkRacks(70, 32)` gives `[32, 32, 6]`
  - `sizeFabric(fabric: 'compute' | 'storage', f: FabricInput, input: HPCSizingInput): { bom: FabricBOM | null; violations: HPCConstraintViolation[]; advisories: HPCAdvisory[] }`
  - `diffFabricCounts(after: FabricCounts, before: FabricCounts): FabricCounts`. It applies `diffCounts` to `{ leafs, aggregations, spines, ufmAppliances }`, pairs `cabling` entries by `tier`, and applies `diffCounts` to their numeric fields only (`tier` and `medium` are kept from `after`).

Flow, all pure:
1. Validate node counts. If `deployed + quote > target`, return the violation with every fabric `null`.
2. For each fabric: get the leaf/spine specs and the NIC mode for `f.tech`.
   - Tech mismatch or unsupported speed gives a violation and `bom: null`.
   - Otherwise `endpoints(n) = n·nicsPerNode·linksPerCage` and `params = { leafRadix: logicalPorts(leaf, speed), spineRadix: logicalPorts(spine, speed), blockingRatio }`.
3. Compute `target = designFatTree(endpoints(targetNodes), params)`. If it is `null`, emit `HPC_FABRIC_CAPACITY_EXCEEDED`.
4. Compute `counts(n)` as `builtSwitches` plus `ufmAppliances` plus cabling per tier.
   - `ufmAppliances = 2` when the technology is InfiniBand, `n > 0`, and one of: `forceUfm`, the leaf has no `internalSmMaxNodes`, or `endpoints(target) > internalSmMaxNodes`.
   - `existing = counts(deployed)`, `toOrder = diffFabricCounts(counts(deployed + quote), existing)`, `target = counts(targetNodes)`.
5. Advisories:
   - `HPC_RECABLING_REQUIRED` when the policy is `pro-rata` and `toOrder.spines + existing.spines < target.spines`.
   - Reach checks for the node-leaf tier (`nodeLeafDistanceM`) and the switch tiers (`switchDistanceM`).
   - `HPC_UNVERIFIED_CATALOG` for each unverified model used.
   - `HPC_SPINE_ROUNDING { fabric, requiredSpines, roundedSpines, uplinksPerLeaf }` when `target.spines > target.spinesBeforeRounding`. The message suggests a blocking ratio whose `up` has more divisors.
6. Frontend: when `quoteNodes > 0`, call `calculateBOM({ ...DEFAULT_ETH_INPUT, racks: chunkRacks(quoteNodes, nodesPerRack), portsPerServerFrontend, portsPerServerBackend: oobPortsPerNode, connectivityType, cableType, leafModel, spineModel, rackSize, serverUHeight: nodeUHeight })`. Otherwise `null`. Merge its violations and advisories.

- [ ] **Step 1: Write the failing tests**
  - Reference fixture with `DEFAULT_HPC_INPUT` but `nodeLeafMedium: 'optics'`:
    - `compute.levels === 2`, `compute.target` has `leafs 32`, `spines 16`.
    - `compute.toOrder` has `leafs 8`, `spines 16`, `ufmAppliances 0` (1024 ≤ 2000).
    - The `toOrder` node-leaf tier is `{ links: 256, cables: 256, switchTransceivers: 128, nicTransceivers: 256 }`.
    - `frontendBom` is not null, with 8 racks.
  - The same input with `spinePolicy: 'pro-rata'` gives `toOrder.spines === 4` and one `HPC_RECABLING_REQUIRED`.
  - `targetNodes: 3000` gives `ufmAppliances: 2` in `toOrder` (3000 > 2000), and `levels: 3`.
  - Review Focus 1: `quoteNodes: 0` gives all `toOrder` numbers 0 and `frontendBom === null`.
  - `deployedNodes: 256, quoteNodes: 256, day-one` gives `toOrder.spines === 0` and `toOrder.leafs === 8`.
  - `deployed + quote > target` gives `HPC_NODE_COUNT_EXCEEDS_TARGET` and `compute === null`.
  - Review Focus 5: `compute.tech: 'ethernet'` with leaf `QM9700` gives `HPC_SWITCH_TECH_MISMATCH`.
  - ConnectX-8 Ethernet on SN5600: 128 nodes × 1 NIC gives 256 endpoints and `leafs === 4`.
  - Review Focus 3: target 70000 on QM9700 gives `HPC_FABRIC_CAPACITY_EXCEEDED` with `maxEndpoints: 65536`.
  - `storage` set to the compute fabric with `nicsPerNode: 1` gives `storage` not null and sized independently.
  - `nodeLeafMedium: 'dac'` with distance 3 on QM9700 (lane 100) gives `HPC_REACH_EXCEEDED { maxReachM: 2 }`.
  - Z9432F-ON as leaf gives `HPC_UNVERIFIED_CATALOG { modelId: 'Z9432F-ON' }`.
  - Z9432F-ON leaf and spine, Ethernet CX7, `blockingRatio: 2`, target 21 nodes gives `HPC_SPINE_ROUNDING { requiredSpines: 2, roundedSpines: 11, uplinksPerLeaf: 11 }`.
  - `diffFabricCounts` on two hand-built `FabricCounts` (one tier each) subtracts the numbers and keeps `tier`/`medium`.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/domain/engine/hpc-sizing.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the functions listed in Interfaces**
  Keep each step a small named function. No function may exceed about 40 lines.

- [ ] **Step 4: Run the tests and check they pass, then run the full suite**
  Run: `npx vitest run` and `npx tsc --noEmit`. Expected: all green; existing engine tests unchanged.

- [ ] **Step 5: Commit**
  `feat(hpc): compose calculateHPCBOM with fat-tree, cabling and frontend`

---

### Task 7: Stores, AppMode wiring and profiles

**Files:**
- Create: `src/store/lazyStorage.ts`
- Modify: `src/store/inputStore.ts`, `src/store/fcInputStore.ts`, `src/store/convergedInputStore.ts` (use `createLazyStorage`)
- Create: `src/store/hpcInputStore.ts`
- Create: `src/store/hpcResultStore.ts`
- Test: `src/store/hpcInputStore.test.ts`, `src/store/hpcResultStore.test.ts`
- Modify (replace the inline `'ethernet' | 'fc' | 'converged'` with `AppMode`): `src/App.tsx`, `src/components/TopBar.tsx`, `src/components/ModeSelector.tsx`, `src/features/input/InputPage.tsx`, `src/features/sizing/ResultsPage.tsx`, `src/components/ProfileManager.tsx`
- Modify: `src/components/ProfileManager.tsx` (save and load `hpc` input; `serverCount = targetNodes`)

**Interfaces:**
- Produces:
  - `createLazyStorage<S>(): PersistStorage<S>` (the same behavior as the inline adapter in `convergedInputStore.ts`). `inputStore`, `fcInputStore` and `convergedInputStore` migrate to it, with behavior unchanged, which removes 3 copies. Their existing tests are the guard.
  - `useHPCInputStore` (`{ input, setInput(partial), resetInput() }`, key `'netstack-hpc-input'`, `version: 1`)
  - `useHPCResultStore` (`{ bom: HPCBOM | null, violations, advisories }`, recomputed through a module-level subscription, as in `convergedResultStore.ts`)
  - `mergeHPCInput(persisted: unknown): HPCSizingInput`, an exported pure merge. Nested `compute`, `frontend` and a non-null `storage` are merged over defaults. A missing `storage` key falls back to the default.

- [ ] **Step 1: Write the failing tests**
  - `mergeHPCInput({ input: { targetNodes: 64, compute: { nicsPerNode: 2 } } })` keeps `compute.leafModel === 'QM9700'`, has `compute.forceUfm === false`, has `storage === null`, and parses with `HPCSizingInputSchema` (Review Focus 4).
  - `mergeHPCInput(undefined)` equals `DEFAULT_HPC_INPUT`.
  - `setInput({ quoteNodes: 512 })` updates `useHPCResultStore.getState().bom?.compute?.toOrder.leafs` to 16.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/store/hpc`. Expected: FAIL.

- [ ] **Step 3: Implement the stores and replace the mode unions**
  `AppMode` replaces the 6 inline unions. TypeScript then flags every non-exhaustive branch. Add an `hpc` branch only where needed: InputPage, ResultsPage, the topology and rack routes in App, TopBar export, and ProfileManager. Until Tasks 8–12 exist, use `PlaceholderTab` for those branches.

- [ ] **Step 4: Run all tests and the type check**
  Run: `npx vitest run` and `npx tsc --noEmit`. Expected: green.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC stores, AppMode type and profile support`

---

### Task 8: Mode selector, input accordion and i18n

**Files:**
- Modify: `src/components/ModeSelector.tsx` (4th button `hpc`, rendered from an `AppModeSchema.options.map(...)` instead of 4 copy-pasted buttons)
- Create: `src/features/input/HPCInputAccordion.tsx`
- Test: `src/features/input/HPCInputAccordion.test.tsx`
- Modify: `src/features/input/InputPage.tsx`
- Modify: `src/i18n/locales/{en,fr,de,it}/translation.json` (`mode.hpc` plus an `hpc.*` block)
- Create: `src/i18n/locales.test.ts` (key-parity guard for all locales)

**Interfaces:**
- Consumes: `useHPCInputStore` (Task 7), `HPC_SWITCH_CATALOG` (Task 1).
- Produces:
  - `switchModelsFor(tech: FabricTech): HPCSwitchModelId[]`, exported from `src/domain/catalog/hpc.ts`, with a test added to `hpc.test.ts`

Accordion sections (spec §5.7), using the existing `accordion`, `select` and `input` UI components and the `EthInputAccordion` layout:
- Size & phases: target, quote, deployed, spine policy
- Node: NIC model, NICs per node
- Compute fabric: tech, leaf, spine, blocking ratio, the two media, force UFM
- Storage fabric: an enable toggle, then the same fields
- Frontend & OOB
- Racks & distances

**Dependent selects.** Changing `tech` resets the leaf and spine models to `switchModelsFor(tech)[0]` when the current model doesn't match the new tech.

- [ ] **Step 1: Write the failing tests**
  - `switchModelsFor('ethernet')` contains `SN5600` but not `QM9700`.
  - The accordion renders the "Target nodes" field.
  - Selecting tech Ethernet sets `compute.leafModel` to an Ethernet model (Review Focus 5).
  - Turning storage on sets `storage` to a copy of `compute`.
  - `locales.test.ts`: the flattened key sets of `fr`, `de` and `it` equal the one of `en`.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/features/input/HPCInputAccordion.test.tsx src/i18n src/domain/catalog/hpc.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the accordion, the selector map and the i18n keys**
  Write real translations in all 4 languages, not English copies.

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC mode selector entry, input form and i18n`

---

### Task 9: HPC BOM panel

**Files:**
- Create: `src/features/sizing/hpc/HPCBOMPanel.tsx`
- Test: `src/features/sizing/hpc/HPCBOMPanel.test.tsx`
- Modify: `src/features/sizing/ResultsPage.tsx`, `src/components/TopBar.tsx` (summary for `hpc`)

**Interfaces:**
- Consumes: `useHPCResultStore` with `useShallow`; existing `BOMPanel` sub-rendering reused for `frontendBom`; `AdvisoryAlert`.
- Produces: `HPCBOMPanel()`.

Sections:
- Compute, then Storage (when present), each with:
  - a levels / ratio badge;
  - a switch table with "To order / Existing / Target" columns for leafs, aggregations (3-level only), spines and UFM;
  - a cabling table per tier (links, cables, switch optics, NIC optics).
- Frontend & OOB, reusing the existing Ethernet BOM rendering.
- Violations (red) and advisories (amber).

- [ ] **Step 1: Write the failing tests**
  - With the default input, the panel shows "8" for leafs to order and "16" for target spines.
  - With `quoteNodes: 0` there is no frontend section.
  - A `HPC_RECABLING_REQUIRED` advisory renders as amber, not red.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/features/sizing/hpc`. Expected: FAIL.

- [ ] **Step 3: Implement the panel**

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC BOM panel`

---

### Task 10: HPC topology

**Files:**
- Create: `src/features/topology/hpc/buildHPCTopologyGraph.ts` (+ `.test.ts`)
- Create: `src/features/topology/hpc/HPCTopologyTab.tsx`
- Modify: `src/features/topology/index.ts`, `src/App.tsx` (route)

**Interfaces:**
- Consumes: `HPCBOM`; the existing `TopologyGraphResult`, `SwitchNode`, `TopologyCanvas`, `TopologyLegend`.
- Produces:
  - `switchStatus(index: number, existing: number, toOrder: number): 'existing' | 'this-phase' | 'future'`
  - `buildHPCTopologyGraph(bom: HPCBOM, fabric: 'compute' | 'storage'): TopologyGraphResult`

Rules:
- Each tier (spine, aggregation, leaf) is one row. Switches are drawn individually when a tier has ≤ 16 of them. Otherwise the tier is drawn as one aggregate node per status, e.g. "QM9700 ×24 (future)".
- Edges are drawn between individual switches only when both tiers are individual. Otherwise there is one edge per aggregate pair.
- Status uses the ADR-0019 visual convention (existing = muted, this phase = primary, future = dashed).

- [ ] **Step 1: Write the failing tests**
  - `switchStatus(0, 1, 2)` is `'existing'`, `switchStatus(2, 1, 2)` is `'this-phase'`, and `switchStatus(3, 1, 2)` is `'future'`.
  - With the default input, the graph has 16 individual spine nodes, the leaf tier is aggregated (32 > 16) into nodes `this-phase ×8` and `future ×24`, and no node id is duplicated.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/features/topology/hpc`. Expected: FAIL.

- [ ] **Step 3: Implement the builder and the tab**
  The tab has a compute/storage toggle when storage exists.

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC fabric topology view`

---

### Task 11: HPC rack elevation

**Files:**
- Create: `src/features/rack-elevation/utils/buildHPCNetworkRackDevices.ts` (+ `.test.ts`)
- Create: `src/features/rack-elevation/HPCRackElevationTab.tsx`
- Modify: `src/features/rack-elevation/index.ts`, `src/App.tsx` (route)

**Interfaces:**
- Consumes:
  - `buildRackDevices(frontendBom, i)` for compute racks (nodes + frontend ToR + OOB)
  - `positionDeviceGroup` and `RackDevice` (existing)
  - `HPC_SWITCH_CATALOG[*].uHeight`
- Produces: `buildHPCNetworkRackDevices(bom: HPCBOM, rackUnits: number): RackDevice[][]`. It covers the `toOrder` leafs, aggregations, spines and UFM (1U each), for compute then storage, packed into as many network racks as needed.

- [ ] **Step 1: Write the failing tests**
  - Default input in a 42U rack: 8 QM9700 leafs + 16 spines = 24U, so 1 rack with 24 devices.
  - Q3400-RA 4U × 12 in 42U gives 2 racks.
  - `quoteNodes: 0` with day-one deployed gives `[]`.

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/features/rack-elevation/utils/buildHPCNetworkRackDevices.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the builder and the tab**
  The tab renders compute racks through the existing `RackFrame` and `ServerDevice`.

- [ ] **Step 4: Run the tests and check they pass**
  Expected: PASS.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC rack elevation`

---

### Task 12: CSV and PDF export

**Files:**
- Modify: `src/features/export/types.ts` (add `'Appliance'` to `CsvRow.category`)
- Create: `src/features/export/exportHPCCsv.ts` (+ `.test.ts`)
- Create: `src/features/export/exportHPCPdf.ts` (+ `.test.ts`)
- Create: `src/features/export/pdf/HPCNetStackDocument.tsx`, `src/features/export/pdf/HPCFabricPage.tsx`
- Modify: `src/features/export/index.ts`, `src/components/TopBar.tsx` (the `hpc` export branch)

**Interfaces:**
- Consumes: `buildCsvRows` and `wrapCsvValue` (existing); `CoverPage`, `BOMPage`, `ViolationsPage` (existing, for the frontend part).
- Produces:
  - `buildHPCCsvRows(bom: HPCBOM): CsvRow[]` (quantities are **to order**; the notes column carries "existing: N / target: M")
  - `buildHPCCsvString(bom: HPCBOM): string` (UTF-8 BOM, CRLF, sections "Compute fabric", "Storage fabric", "Frontend & OOB")
  - `generateHPCPdfBlob(bom: HPCBOM): Promise<Blob>` (lazy-loaded like `generateConvergedPdfBlob`)

- [ ] **Step 1: Write the failing tests**
  - The default CSV contains the row `Switch,QM9700,Leaf,8,…`, the row `Switch,QM9700,Spine,16,…` and a `Section,Frontend & OOB` line.
  - Storage `null` gives no storage section.
  - With `forceUfm` there is an `Appliance,UFM,…,2` row.
  - The PDF blob type is `application/pdf` (mirror `exportConvergedPdf.test.ts`).

- [ ] **Step 2: Run the tests and check they fail**
  Run: `npx vitest run src/features/export/exportHPC`. Expected: FAIL.

- [ ] **Step 3: Implement the CSV and PDF exports**

- [ ] **Step 4: Run the tests and check they pass, then run the full suite and the build**
  Run: `npx vitest run`, `npx tsc --noEmit` and `npx vite build`. Expected: all green, and the PDF chunk stays lazy.

- [ ] **Step 5: Commit**
  `feat(hpc): add HPC CSV and PDF export`

---

### Task 13: Documentation

**Files:**
- Modify: `docs/userguide.md`
  - add the section "HPC Cluster Mode" after "Converged Mode": how it works, the inputs table, phases and spine policy, reading the BOM (to order / existing / target), alerts and advisories, and links to both reference docs;
  - add the 4th button in "Mode Selector".
- Modify: `CLAUDE.md`
  - Project line: 4 modes.
  - Add an "HPC Domain" subsection (catalog, schemas, `engine/hpc/*`, `hpc-sizing.ts`).
  - Stores: `hpcInputStore` and `hpcResultStore`.
  - Hardware Catalog: an HPC table summary with a pointer to `docs/reference/`.
  - Sizing Formulas: the fat-tree formulas from ADR-0027.
- Modify: `docs/CHANGELOG.md` (an `[Unreleased]` "Added" entry for the HPC Cluster mode, ADR-0023…0027 and the reference catalogs).
- Modify: `docs/prd.md` (the mode list now includes HPC Cluster).
- Modify: `.planning/ROADMAP.md` (a v7.0 milestone, "HPC Cluster", with the phases of this plan) and `.planning/PROJECT.md` (requirements under Active).
- Modify: `docs/reference/hpc-ai-hardware-catalog.md` (note why Q3200-RA and Z9432F-ON are not ✅ in the app).

- [ ] **Step 1: Write the documentation**
  Every formula and value must match the code and tests: copy the numbers from the Task 2/3/6 fixtures.

- [ ] **Step 2: Verify**
  Run: `npx vitest run && npx tsc --noEmit && npx vite build`, then `grep -n "hpc\|HPC" CLAUDE.md docs/userguide.md docs/CHANGELOG.md`. Expected: green, and each file mentions the mode.

- [ ] **Step 3: Commit**
  `docs(hpc): document HPC Cluster mode, formulas and catalogs`
