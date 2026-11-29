# HPC Multi-Plane Fabrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `planes` setting (1, 2, 4 or 8) per HPC fabric. Each plane is sized as an independent fat-tree carrying 1/P of the links. Totals reach the BOM, cabling, topology, rack elevation and the CSV/PDF exports.

**Architecture:** Multiplier model (spec §4, approach A). `sizeFabric` checks that the node links split evenly over the planes. It sizes one plane with the existing `designFatTree` / `builtSwitches` / cabling helpers, then multiplies the switch, UFM and switch-tier counts by P. Node-leaf cabling is computed on fabric totals, with physical NIC cages, so NIC-side optics are never multiplied. `FabricBOM` carries totals plus `planes`, and the views divide by P where they show one plane.

**Tech Stack:** TypeScript strict, Zod v4, React 19, Zustand v5, @xyflow/react, @react-pdf/renderer, react-i18next (en/fr/de/it), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-hpc-multi-plane-design.md`

## Global Constraints

- Allowed plane counts are `1, 2, 4, 8`, and absent means 1. The tuple is `PLANE_COUNTS = [1, 2, 4, 8] as const` in `src/domain/catalog/hpc-types.ts`.
- `FabricInputSchema.planes` is optional, so the persisted store needs no version bump. `hpcInputStore` stays at version 2.
- Uneven split: `HPC_PLANE_SPLIT_UNEVEN { fabric, linksPerNode, planes }` is a blocking violation. The fabric is not sized (`bom: null`), as with the other blocking violations. Never round.
- `linksPerNode = nicsPerNode × cabledCages × linksPerCage(speed)` (existing values). Per-plane endpoints = `nodes × linksPerNode / P`.
- Switches (leafs, aggregations, spines) are per plane × P for target, existing and to-order.
- UFM: the internal-SM rule is applied per plane, on the per-plane target endpoints. UFM appliances are then per plane × P.
- Switch tiers (`leaf-upper`, `aggregation-spine`) are per plane × P.
- Node-leaf links total `nodes × linksPerNode`. Node-leaf `nicTransceivers` and copper cables are counted on the physical NIC cages (`nodes × nicsPerNode × cabledCages`) and are never multiplied by P.
- `levels`, `down`, `up` and `oversubscriptionRatio` are per plane, which makes them identical across planes.
- `planes = 1` changes nothing: every existing expected value stays unchanged. Hand-built `FabricBOM` fixtures (in `buildHPCNetworkRackDevices.test.ts`, lines 19 and 61) gain `planes: 1` only, since `planes` is required on the output type.
- Out of scope: heterogeneous planes, adding planes in a later phase, routing/SHARP, rail grouping.
- Layering: domain stays pure TS, types come from `z.infer`, violations are typed, TDD with a red step shown, i18n parity across the 4 locales (`src/i18n/locales.test.ts`), and Zustand selectors use `useShallow`.
- Tooling: use local binaries only: `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/vite build`. `npx tsc` picks a global tsc that fails with TS5102.
- Commits: `git commit -F <scratchpad file>`, never squash, end each message with the session's attribution trailer lines.

## Review Focus

1. **Advisory numbers with P > 1.** `HPC_SPINE_ROUNDING` (`requiredSpines`, `roundedSpines`) and `HPC_RECABLING_REQUIRED` (`spinesThisPhase`, `targetSpines`) must compare like with like. Both are fabric totals (×P). Today they would mix per-plane and total values. Test in Task 2.
2. **Storage fabric with planes**, alongside a single-plane compute fabric. The two are sized independently, and the storage BOM carries its own `planes`. Test in Task 2.
3. **Persisted or profile state with `planes: 3`.** It must be rejected by the schema: rehydrate falls back to defaults and a profile load is refused (existing behaviour). An absent `planes` loads as 1. Test in Task 2.
4. **NIC change that breaks the split** (for example a CX-8 at 2 links with 2 planes, switched to a CX-7 at 1 link). The fabric shows the uneven-split violation in the BOM panel. The planes select keeps its value, and nothing crashes. Test in Task 5.
5. **Topology of a large plane** (more than 16 switches per tier per plane). The aggregated nodes show per-plane counts, not totals. Test in Task 4.

---

### Task 1: Research multi-plane NIC configurations, catalog modes, ADR-0029

**Files:**
- Modify: `docs/reference/hpc-ai-hardware-catalog.md` (new section "Multi-plane configurations")
- Modify: `src/domain/catalog/hpc.ts` (NIC `modes`, only for sourced breakouts that are missing)
- Test: `src/domain/catalog/hpc.test.ts`
- Create: `docs/adr/0029-hpc-multi-plane-fabrics.md`

**Interfaces:**
- Produces: possibly new `NicMode` entries (`{ speedGbps, linksPerCage }`) on existing NICs. No new types.

- [ ] **Step 1: Research.** Search with a Perplexity search tool if one is available; otherwise use WebSearch with mode "extended". The `perplexity-docs` tools only cover Perplexity's own site, so they don't count. Then open the vendor page. Find the official multi-plane configurations, giving for each the plane count, the links/speed per plane, and IB vs Ethernet:
  - ConnectX-8 (C8180, C8240, C8220);
  - ConnectX-9 (C9180, C9240);
  - BlueField-3;
  - Broadcom Thor 2 / Thor Ultra.
  
  Known lead: the NVIDIA Network Operator Spectrum-X page says CX-8 runs 1, 2 or 4 planes, swplb/hwplb (https://docs.nvidia.com/networking/display/kubernetes2670/spectrum-x/spectrum-x.html). Also check Quantum-X800 (IB XDR) multi-plane guidance and Spectrum-X RA 2.3.
- [ ] **Step 2: Write the reference section.** Add a table to `hpc-ai-hardware-catalog.md`: NIC, tech, planes, links × speed per plane, mark ✅/⚠️/❌, source URL. Rows without a source stay out (spec §5.5).
- [ ] **Step 3: Failing test for each new mode.** Only add a mode when a ✅ row needs a breakout the catalog lacks (spec example: CX-8 800G as 4×200G on InfiniBand). Assert it in `hpc.test.ts`, for example `expect(HPC_NIC_CATALOG['CX8-C8180'].modes.infiniband).toContainEqual({ speedGbps: 200, linksPerCage: 4 })`. Run `./node_modules/.bin/vitest run src/domain/catalog/hpc.test.ts`. Expected: FAIL. If research finds no missing mode, record that in the report and skip steps 3–5.
- [ ] **Step 4: Add the modes** in `hpc.ts`, keeping the fastest-first order. The existing catalog-parse test must still pass.
- [ ] **Step 5: Run** `./node_modules/.bin/vitest run`. Expected: all pass.
- [ ] **Step 6: Write ADR-0029, "Multi-plane fabrics".** Same layout as ADR-0026: Status Accepted, Date 2026-11-29. Record the multiplier model, the 1/2/4/8 set, the uneven split as a violation, the UFM rule per plane (each IB plane is its own subnet), the NIC-cage rule for optics, and the one-plane topology. Name the rejected approaches (explicit plane instances; planes as fabric roles).
- [ ] **Step 7: Commit** with message `docs(hpc): multi-plane NIC configurations and ADR-0029`, or `feat(hpc): …` if modes were added.

### Task 2: Schema and engine

**Files:**
- Modify: `src/domain/catalog/hpc-types.ts` (`PLANE_COUNTS`)
- Modify: `src/domain/schemas/hpc-input.ts` (`planes`)
- Modify: `src/domain/schemas/hpc-bom.ts` (`FabricBOM.planes`, new violation)
- Modify: `src/domain/engine/hpc-sizing.ts`
- Modify: `src/features/sizing/hpc/hpcMessages.ts` (`violationBody` case: the switch is exhaustive, so tsc needs it)
- Modify: `src/i18n/locales/{en,fr,de,it}/translation.json` (`hpc.bom.violationPlaneSplit`)
- Test: `src/domain/engine/hpc-sizing.test.ts`, `src/store/hpcInputStore.test.ts` (or the existing parse test for `parseHPCProfileInput`)
- Modify: `src/features/rack-elevation/utils/buildHPCNetworkRackDevices.test.ts` (add `planes: 1` to the two hand-built fixtures; nothing else)

**Interfaces:**
- Produces:
  - `PLANE_COUNTS = [1, 2, 4, 8] as const`, `type PlaneCount = (typeof PLANE_COUNTS)[number]`.
  - `FabricInputSchema.planes: z.literal(PLANE_COUNTS).optional()`.
  - `FabricBOMSchema.planes: z.literal(PLANE_COUNTS)`, always set (1 when the input omits it). All other `FabricBOM` counts are fabric totals.
  - Violation `{ code: 'HPC_PLANE_SPLIT_UNEVEN', fabric: FabricRole, linksPerNode: number, planes: number }`.
  - `HPC_FABRIC_CAPACITY_EXCEEDED.endpoints` and `maxEndpoints` are per plane (ruling: capacity is a per-plane property).
  - Copy: en `"{{fabric}}: {{linksPerNode}} links per node cannot be split evenly over {{planes}} planes."`; fr/de/it translated.

Fixtures (QM9700 leaf and spine at 400G, 64 ports; optics node-leaf as in `base`; `quoteNodes` 256 unless stated):

- [ ] **Step 1: Write the failing tests** in a new `describe('calculateHPCBOM multi-plane')`:

```ts
const cx8 = { nicModel: 'CX8-C8180' as const };           // IB 400G = 2 links per cage
it('planes 1 equals today (absent and explicit 1 give the same BOM)', () => {
  const { input: _a, ...a } = calculateHPCBOM(withCompute(cx8));
  const { input: _b, ...b } = calculateHPCBOM(withCompute({ ...cx8, planes: 1 }));
  expect(b).toEqual(a);
  expect(calculateHPCBOM(base).compute?.planes).toBe(1);
});
it('CX-8 over 2 planes: per-plane UFM rule, totals ×2, NIC optics per cage', () => {
  const one = calculateHPCBOM(withCompute(cx8)).compute;
  const two = calculateHPCBOM(withCompute({ ...cx8, planes: 2 })).compute;
  expect(one?.target).toMatchObject({ leafs: 64, spines: 32, ufmAppliances: 2 }); // 2048 > 2000 SM
  expect(two?.target).toMatchObject({ leafs: 64, spines: 32, ufmAppliances: 0 }); // 1024 per plane
  expect(two).toMatchObject({ planes: 2, levels: 2, down: 32, up: 32 });
  const nl = two?.target.cabling.find((c) => c.tier === 'node-leaf');
  expect(nl).toMatchObject({ links: 2048, nicTransceivers: 1024, switchTransceivers: 1024 });
  expect(two?.target.cabling.find((c) => c.tier === 'leaf-upper')?.links).toBe(2048);
});
it('8 NICs over 4 planes stay 2-level where one plane needs 3', () => {
  const eight = { nicModel: 'CX7-OSFP' as const, nicsPerNode: 8 };
  expect(calculateHPCBOM(withCompute(eight)).compute?.levels).toBe(3);
  const four = calculateHPCBOM(withCompute({ ...eight, planes: 4 })).compute;
  expect(four).toMatchObject({ planes: 4, levels: 2 });
  expect(four?.target).toMatchObject({ leafs: 256, aggregations: 0, spines: 128, ufmAppliances: 8 });
  expect(four?.toOrder).toMatchObject({ leafs: 64, spines: 128 });       // day-one, 256 of 1024 nodes
});
it('rejects an uneven split', () => {
  const b = calculateHPCBOM(withCompute({ planes: 2 }));                  // CX7-OSFP, 1 link per node
  expect(b.compute).toBeNull();
  expect(b.violations).toContainEqual({ code: 'HPC_PLANE_SPLIT_UNEVEN', fabric: 'compute', linksPerNode: 1, planes: 2 });
});
it('advisories compare fabric totals', () => {
  const b = calculateHPCBOM(withCompute({ ...cx8, planes: 2 }, { spinePolicy: 'pro-rata' }));
  const r = b.advisories.find((a) => a.code === 'HPC_RECABLING_REQUIRED');
  expect(r).toMatchObject({ targetSpines: 32 });
  expect(r && 'spinesThisPhase' in r && r.spinesThisPhase % 2).toBe(0);
});
it('storage planes are independent of compute', () => {
  const b = calculateHPCBOM({ ...base, storage: { ...base.compute, ...cx8, planes: 2 } });
  expect(b.compute?.planes).toBe(1);
  expect(b.storage?.planes).toBe(2);
});
```

  Store/profile test: a persisted fabric with `planes: 3` falls back to defaults on rehydrate, and `parseHPCProfileInput` returns `null` for it. A fabric without `planes` parses with `planes` undefined.

- [ ] **Step 2: Run** `./node_modules/.bin/vitest run src/domain/engine/hpc-sizing.test.ts`. Expected: FAIL (unknown `planes`). Paste the red line in the report.
- [ ] **Step 3: Implement.**
  - Add `planes: PlaneCount` to `FabricCtx`, read as `f.planes ?? 1`.
  - In `sizeFabric`, after the speed check, return the uneven violation when `(f.nicsPerNode * linksPerNic) % planes !== 0`.
  - `sizeFabric` computes its own `endpoints` inline, for `designFatTree` and the capacity violation. Divide it by P as well; otherwise the design is sized for the whole fabric and then multiplied by P a second time.
  - `endpointsFor` returns per-plane endpoints (`/ planes`). `designFatTree`, `builtSwitches` and `ufmCount` then work per plane unchanged.
  - In `countsAt`: multiply the per-plane switch counts, the UFM count and the `leaf-upper`/`aggregation-spine` tier counts by P. Call `nodeLeafCounts` with total links `endpointsFor × P`, physical `nicCages` (unchanged expression) and total leafs `sw.leafs × P`.
  - Scale `spinesBeforeRounding` by P too, so the rounding advisory compares totals.
  - Emit `planes` in `toBom`.
  - Add the `violationBody` case and the i18n key in 4 locales.
- [ ] **Step 4: Run** `./node_modules/.bin/vitest run` and `./node_modules/.bin/tsc --noEmit`. Expected: all pass, 0 errors. Every pre-existing HPC test is unchanged.
- [ ] **Step 5: Commit** with message `feat(hpc): multi-plane fabric sizing`.

### Task 3: BOM panel, CSV and PDF

**Files:**
- Modify: `src/features/sizing/hpc/HPCBOMPanel.tsx` (`FabricSection`)
- Modify: `src/features/export/exportHPCCsv.ts` (`notesFor`)
- Modify: `src/features/export/pdf/HPCFabricPage.tsx` (header line)
- Modify: i18n 4 locales: `hpc.bom.planesBadge`, `hpc.bom.perPlane`
- Test: `HPCBOMPanel.test.tsx`, `exportHPCCsv.test.ts`, `exportHPCPdf.test.ts`

**Interfaces:**
- Consumes: `FabricBOM.planes` (Task 2); counts are totals.
- Copy (en):
  - `planesBadge`: `"{{planes}} planes"`;
  - `perPlane`: `"{{perPlane}} per plane × {{planes}}"`.

- [ ] **Step 1: Failing tests.**
  - Panel with a 2-plane compute BOM: the badge text `2 planes` is present. The leaf row's target cell shows `64` and `32 per plane × 2`.
  - Panel with a 1-plane BOM: no badge and no per-plane text.
  - CSV leaf row notes equal `existing: 0 / target: 64; 2 planes × 32 per plane`. For 1 plane the notes are unchanged (`existing: 0 / target: 64`).
  - PDF header contains `2 planes`.
  
  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - Badge after the ratio badge, only when `planes > 1`.
  - Each switch/UFM cell (to order, existing, target) shows the total, then a muted `perPlane` line when `planes > 1`.
  - CSV quantities stay totals. The notes append `; {P} planes × {target/P} per plane` when `planes > 1`.
  - PDF header appends `, {P} planes` when `planes > 1`. The PDF stays English, like the existing header.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass, including i18n parity.
- [ ] **Step 4: Commit** with message `feat(hpc): show planes in BOM and exports`.

### Task 4: Topology and rack elevation

**Files:**
- Modify: `src/features/topology/hpc/buildHPCTopologyGraph.ts`
- Modify: `src/features/topology/hpc/HPCTopologyTab.tsx` (label)
- Modify: `src/features/rack-elevation/utils/buildHPCNetworkRackDevices.ts`
- Modify: i18n 4 locales: `hpc.topology.planeLabel`
- Test: `buildHPCTopologyGraph.test.ts`, `buildHPCNetworkRackDevices.test.ts`

**Interfaces:**
- Consumes: `FabricBOM.planes`. Every target/existing/toOrder count is divisible by `planes` (Task 2).
- Produces: `buildHPCTopologyGraph` signature unchanged. It draws one plane: every count it reads is divided by `planes`. `buildHPCNetworkRackDevices` signature unchanged.
- Copy (en): `planeLabel`: `"Plane 1 of {{planes}} (identical ×{{planes}})"`.

- [ ] **Step 1: Failing tests.**
  - Topology, 2-plane BOM with target 64 leafs / 32 spines (from Task 2's CX-8 case): leaf nodes sum to 32 by `data.count`, spine nodes sum to 16. Since 32 > 16 the leaf tier is aggregated, and each aggregate count is per plane (Review Focus 5).
  - Topology for a 1-plane BOM: output equals today's.
  - Rack, 2-plane BOM whose `toOrder` is 4 leafs / 2 spines: the device ids are `hpc-compute-p1-leaf-1`, `hpc-compute-p1-leaf-2`, `hpc-compute-p1-spine-1`, `hpc-compute-p2-leaf-1`… and labels read `compute plane 1 Leaf 1`. Plane 2's devices start a new rack: no rack holds devices of two planes.
  - Rack for a 1-plane BOM: ids and labels are unchanged from today.
  
  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - Topology: divide the counts by `planes` before `tierEntries`. The simplest form is a local per-plane view of the `FabricBOM`.
  - Tab: render `planeLabel` above the canvas when `planes > 1`.
  - Rack: when `planes > 1`, build `fabricDevices` per plane with per-plane `toOrder` counts (total / P) and the `p{n}` id/label parts. `packRacks` runs per plane, then the results are concatenated. UFM appliances are per plane too.
- [ ] **Step 3: Run** vitest and tsc. Expected: pass.
- [ ] **Step 4: Commit** with message `feat(hpc): draw one plane and group racks per plane`.

### Task 5: Planes input and documentation

**Files:**
- Modify: `src/features/input/HPCInputAccordion.tsx` (fabric fields for compute and storage, next to the cabled-ports field)
- Modify: i18n 4 locales: `hpc.planes`
- Modify: `docs/userguide.md`, `docs/CHANGELOG.md`, `CLAUDE.md` (HPC domain and fat-tree sections), `docs/superpowers/specs/2026-11-29-hpc-multi-plane-design.md` (Status: Implemented)
- Test: `HPCInputAccordion.test.tsx`, `HPCBOMPanel.test.tsx`

**Interfaces:**
- Consumes: `FabricInput.planes`, `PLANE_COUNTS` (Task 2).
- Copy (en): `hpc.planes`: `"Planes"`. The options are `1, 2, 4, 8`.

- [ ] **Step 1: Failing tests.**
  - The compute select labelled `Planes` lists 1/2/4/8 and shows 1 by default. Choosing 2 sets `compute.planes` to 2 in the store. The storage fabric has its own select.
  - Review Focus 4: store compute = CX8-C8180 at 400G with `planes: 2`, then switch the NIC to CX7-OSFP through the NIC select. The planes select still shows 2, and the BOM panel shows the uneven-split violation text.
  
  Run them. Expected: FAIL.
- [ ] **Step 2: Implement** the select with the same Select component and pattern as the existing speed select. A change goes through `normalizeFabric({ ...fabric, planes })` like the other fields. `normalizeFabric` itself leaves `planes` untouched.
- [ ] **Step 3: Docs.**
  - Userguide: a "Multi-plane fabrics" subsection covering what P does, even split, totals vs per plane, and per-cage NIC optics.
  - CHANGELOG: a v7.2 entry.
  - CLAUDE.md: one line under the HPC fat tree, "Planes: per-plane fat-tree × P (ADR-0029)", and the status line.
  - Spec status: Implemented.
- [ ] **Step 4: Run** `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit` and `./node_modules/.bin/vite build`. Expected: all pass, build OK.
- [ ] **Step 5: Commit** with message `feat(hpc): planes select and docs`.
