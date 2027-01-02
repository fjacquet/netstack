# Audit Fixes, Pull Request 2: Exports and Diagrams — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans or superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** Screen, CSV, PDF and diagrams show the same equipment, speeds and design.

**Architecture:** Patch each output (approach A). Two domain helpers give the switch counts to order; one hook captures every diagram against the BOM it was drawn from.

**Spec:** `docs/superpowers/specs/2027-01-02-audit-fixes-design.md` §5.2, plus items found since: AOC reach warning, cropped PDF diagram, empty copper warning values in converged mode, "leaf switches" wording in the spine alert.

**Global constraints:** as in plan 1. Stacked on `fix/audit-quantities` and the dependency update.

## Review Focus
1. Owned spines with an unreachable or overfull design: counts to order stay 0, alerts stay.
2. Inputs changed after viewing a diagram: the PDF shows no diagram rather than an old one.
3. Converged with FC on: the Ethernet picture and the fabric A and B pictures are three different images.
4. Three-tier with a 100G access switch and 25G selected: the speed warning fires in that direction too.
5. HPC frontend: its CSV and PDF reuse these rows and stay consistent.

### Task 1: Counts to order (finding 7)
- Create `src/domain/engine/to-order.ts`: `spinesToOrder(bom: NetworkBOM): number`, `coresToOrder(bom: ThreeTierBOM): number` (0 when the input says already deployed).
- `resultStore` no longer changes BOMs. Used by both BOM panels (table, tiles, totals, "existing" label), both CSVs, both PDF pages and `sources.ts`.
- Diagrams set `status: 'existing'` on owned spines and core; rack labels end with "(existing)".
- [ ] Failing tests, implementation, commit `fix(brownfield): exclude owned switches from orders, keep them in drawings`

### Task 2: Warnings (finding 11, AOC reach, wording)
- New violations in both unions: `SERVER_SPEED_MISMATCH { model, selectedGbE, actualGbE }` and `AOC_DISTANCE_ADVISORY { computedDistanceM, aocLimitM }` (25G 10 m, 100G 30 m; other speeds 30 m). Rendered on screen in four languages, in both CSVs and both PDF alert pages.
- Converged copper warning shows its distance and limit. The spine alert says "leaf and border leaf switches".
- [ ] Failing tests, implementation, commit `fix(alerts): warn on server speed mismatch and AOC reach`

### Task 3: Export rows (findings 1, 11, 12)
- Leaf-spine CSV and PDF list border switches. CSV speeds come from the catalog. FC lists "Host/Storage Cable", `(host + storage ports per fabric) × 2`, on both panels, CSV and PDF.
- A test renders each PDF parts page to text and checks that every switch and cable quantity of the BOM is in the PDF and the CSV.
- [ ] Failing tests, implementation, commit `fix(export): list every switch and cable with its real speed`

### Task 4: Diagrams in the PDF (finding 6, cropped picture)
- `src/features/topology/utils/topologyCapture.ts`: `useTopologyCapture(bom: object | null, slot?: 'main' | 'A' | 'B'): RefObject<HTMLDivElement | null>` and `getTopologyPng(bom: object | null | undefined, slot?): string | undefined`, stored in a `WeakMap` keyed by BOM.
- Capture looks inside its own element and uses the instance's measured bounds.
- [ ] Failing tests, implementation, browser check with a converged PDF, commit `fix(pdf): show the diagram of the exported design, uncropped`

### Task 5: Changelog, user guide, full checks, pull request
