# Roadmap: NetStack

## Milestones

- ✅ **v1.0 MVP** — Phases 1-4 (shipped 2026-03-17)
- ✅ **v1.1 Enhancements** — Phases 5-7 (shipped 2026-03-18)
- ✅ **v2.0 FC SAN & Switch Positioning** — Phases 8-14 (shipped 2026-03-18)
- ✅ **v3.0 Converged Mode** — Phases 15-17 (shipped 2026-03-18)
- ✅ **v4.0 Three-Tier Topology** — Phases 18-20 (shipped 2026-03-19)
- ✅ **v5.0 Unified Ethernet & Configurations** — Phases 21-24 (shipped 2026-03-19)
- ✅ **v6.0 Physical Planning** — Phases 25-28 (shipped 2026-03-19)
- 🚧 **v7.0 HPC Cluster** — Phases 29-41 (in progress)
- 🚧 **v7.1 HPC speed range** — Phase 42 (in progress)

## Phases

<details>
<summary>v1.0 MVP (Phases 1-4) — SHIPPED 2026-03-17</summary>

- [x] Phase 1: Domain Engine (3/3 plans) — completed 2026-03-16
- [x] Phase 2: App Shell and Input Form (3/3 plans) — completed 2026-03-17
- [x] Phase 3: BOM Output and Metrics (2/2 plans) — completed 2026-03-17
- [x] Phase 4: Visualization, Export and Documentation (5/5 plans) — completed 2026-03-17

Full details: `.planning/milestones/v1.0-ROADMAP.md`

</details>

<details>
<summary>v1.1 Enhancements (Phases 5-7) — SHIPPED 2026-03-18</summary>

- [x] Phase 5: Engine Enhancements — racks array, port multipliers, active uplinks (2/2 plans, completed 2026-03-17)
- [x] Phase 6: Input Configuration UI — per-rack editor, port inputs, uplink selector (2/2 plans, completed 2026-03-17)
- [x] Phase 7: Rack Elevation Servers — server slots, U-height, capacity violations (3/3 plans, completed 2026-03-18)

Full details: `.planning/milestones/v1.1-ROADMAP.md`

</details>

<details>
<summary>v2.0 FC SAN & Switch Positioning (Phases 8-14) — SHIPPED 2026-03-18</summary>

- [x] Phase 8: FC Catalog and Schema Foundation — Brocade switch catalog, POD licensing, FC schemas (2/2 plans, completed 2026-03-18)
- [x] Phase 9: Mode Store Isolation — Separate FC stores, no cross-mode contamination (2/2 plans, completed 2026-03-18)
- [x] Phase 10: FC Sizing Engine — `calculateFCBOM()` pure function, dual-fabric, ISL formula, violations (2/2 plans, completed 2026-03-18)
- [x] Phase 11: Switch Positioning (Ethernet) — ToR/MoR/BoR selector, cable advisory, rack elevation (3/3 plans, completed 2026-03-18)
- [x] Phase 12: FC Input and BOM UI — mode selector, FC input form, FC BOM panel (3/3 plans, completed 2026-03-18)
- [x] Phase 13: FC Topology Diagram — dual-fabric ReactFlow, Fabric A blue / Fabric B orange (2/2 plans, completed 2026-03-18)
- [x] Phase 14: FC Export — CSV/PDF extended with FC BOM sections, header export buttons (2/2 plans, completed 2026-03-18)

Full details: `.planning/milestones/v2.0-ROADMAP.md`

</details>

<details>
<summary>v3.0 Converged Mode (Phases 15-17) — SHIPPED 2026-03-18</summary>

- [x] Phase 15: Converged Domain & Store — schema, composed engine, stores, mode selector (2/2 plans, completed 2026-03-18)
- [x] Phase 16: Converged UI — input form, BOM panel, topology, rack elevation (3/3 plans, completed 2026-03-18)
- [x] Phase 17: Converged Export & i18n — CSV/PDF export, 4 locales (2/2 plans, completed 2026-03-18)

Full details: `.planning/milestones/v3.0-ROADMAP.md`

</details>

<details>
<summary>v4.0 Three-Tier Topology (Phases 18-20) — SHIPPED 2026-03-19</summary>

- [x] Phase 18: Three-Tier Domain & Engine — Z-series catalog, tier field, topology selector, TDD engine (3/3 plans, completed 2026-03-18)
- [x] Phase 19: Three-Tier UI & Converged Integration — 4th mode, converged topology selector, input/BOM/topology/rack (3/3 plans, completed 2026-03-18)
- [x] Phase 20: Three-Tier Export & i18n — CSV/PDF export, 4 locales (2/2 plans, completed 2026-03-19)

Full details: `.planning/milestones/v4.0-ROADMAP.md`

</details>

<details>
<summary>v5.0 Unified Ethernet & Configurations (Phases 21-24) — SHIPPED 2026-03-19</summary>

- [x] Phase 21: Unified Ethernet Mode (2/2 plans) — completed 2026-03-19
- [x] Phase 22: Existing Infrastructure Toggle (2/2 plans) — completed 2026-03-19
- [x] Phase 23: Save/Load Configurations (2/2 plans) — completed 2026-03-19
- [x] Phase 24: Dedicated Input Page with Accordion Sections (2/2 plans) — completed 2026-03-19

Full details: `.planning/milestones/v5.0-ROADMAP.md`

</details>

<details>
<summary>v6.0 Physical Planning (Phases 25-28) — SHIPPED 2026-03-19</summary>

- [x] Phase 25: Schema, Geometry Inputs & Advisory Foundation (2/2 plans) — completed 2026-03-19
- [x] Phase 26: Cable Length Engine (2/2 plans) — completed 2026-03-19
- [x] Phase 27: UI & i18n (1/1 plan) — completed 2026-03-19
- [x] Phase 28: Export (1/1 plan) — completed 2026-03-19

Full details: `.planning/milestones/v6.0-ROADMAP.md`

</details>

<details>
<summary>v7.0 HPC Cluster (Phases 29-41) — IN PROGRESS</summary>

Plan: `docs/superpowers/specs/2026-11-28-hpc-cluster-mode-design.md` (ADR-0023 to ADR-0027). Phases 29-41 are complete on branch `feat/hpc-cluster-mode`.

- [x] Phase 29: Task 1 — HPC catalog and types
- [x] Phase 30: Task 2 — Fat-tree design functions
- [x] Phase 31: Task 3 — Phase counts and cabling
- [x] Phase 32: Task 4 — HPC input and BOM schemas
- [x] Phase 33: Task 5 — HPC sizing engine
- [x] Phase 34: Task 6 — Phased BOM, UFM and advisories
- [x] Phase 35: Task 7 — HPC stores
- [x] Phase 36: Task 8 — Mode selector and input form
- [x] Phase 37: Task 9 — BOM panel and i18n
- [x] Phase 38: Task 10 — Topology diagram
- [x] Phase 39: Task 11 — Rack elevation
- [x] Phase 40: Task 12 — CSV and PDF export
- [x] Phase 41: Task 13 — Documentation

</details>

<details>
<summary>v7.1 HPC speed range and NIC vendors (Phase 42) — IN PROGRESS</summary>

Plan: ADR-0028. Link speeds 100-800G (one per fabric), 20 switches and 19 NICs incl. Broadcom, store v2 migration, in-app Reference page, code-review fixes (cage-aligned leaf split, validated rehydrate, empty-BOM export disabled). Implemented on branch `feat/hpc-cluster-mode`.

- [x] Phase 42: v7.1 — speed range, NIC vendors, Reference page, documentation

</details>

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Domain Engine | v1.0 | 3/3 | Complete | 2026-03-16 |
| 2. App Shell and Input Form | v1.0 | 3/3 | Complete | 2026-03-17 |
| 3. BOM Output and Metrics | v1.0 | 2/2 | Complete | 2026-03-17 |
| 4. Visualization, Export and Documentation | v1.0 | 5/5 | Complete | 2026-03-17 |
| 5. Engine Enhancements | v1.1 | 2/2 | Complete | 2026-03-17 |
| 6. Input Configuration UI | v1.1 | 2/2 | Complete | 2026-03-17 |
| 7. Rack Elevation Servers | v1.1 | 3/3 | Complete | 2026-03-18 |
| 8. FC Catalog and Schema Foundation | v2.0 | 2/2 | Complete | 2026-03-18 |
| 9. Mode Store Isolation | v2.0 | 2/2 | Complete | 2026-03-18 |
| 10. FC Sizing Engine | v2.0 | 2/2 | Complete | 2026-03-18 |
| 11. Switch Positioning (Ethernet) | v2.0 | 3/3 | Complete | 2026-03-18 |
| 12. FC Input and BOM UI | v2.0 | 3/3 | Complete | 2026-03-18 |
| 13. FC Topology Diagram | v2.0 | 2/2 | Complete | 2026-03-18 |
| 14. FC Export | v2.0 | 2/2 | Complete | 2026-03-18 |
| 15. Converged Domain & Store | v3.0 | 2/2 | Complete | 2026-03-18 |
| 16. Converged UI | v3.0 | 3/3 | Complete | 2026-03-18 |
| 17. Converged Export & i18n | v3.0 | 2/2 | Complete | 2026-03-18 |
| 18. Three-Tier Domain & Engine | v4.0 | 3/3 | Complete | 2026-03-18 |
| 19. Three-Tier UI & Converged Integration | v4.0 | 3/3 | Complete | 2026-03-18 |
| 20. Three-Tier Export & i18n | v4.0 | 2/2 | Complete | 2026-03-19 |
| 21. Unified Ethernet Mode | v5.0 | 2/2 | Complete | 2026-03-19 |
| 22. Existing Infrastructure Toggle | v5.0 | 2/2 | Complete | 2026-03-19 |
| 23. Save/Load Configurations | v5.0 | 2/2 | Complete | 2026-03-19 |
| 24. Dedicated Input Page | v5.0 | 2/2 | Complete | 2026-03-19 |
| 25. Schema, Geometry Inputs & Advisory Foundation | v6.0 | 2/2 | Complete | 2026-03-19 |
| 26. Cable Length Engine | v6.0 | 2/2 | Complete | 2026-03-19 |
| 27. UI & i18n | v6.0 | 1/1 | Complete | 2026-03-19 |
| 28. Export | v6.0 | 1/1 | Complete | 2026-03-19 |
| 29. HPC Catalog & Types | v7.0 | 1/1 | Complete | 2026-11-28 |
| 30. Fat-Tree Design Functions | v7.0 | 1/1 | Complete | 2026-11-28 |
| 31. Phase Counts & Cabling | v7.0 | 1/1 | Complete | 2026-11-28 |
| 32. HPC Input & BOM Schemas | v7.0 | 1/1 | Complete | 2026-11-28 |
| 33. HPC Sizing Engine | v7.0 | 1/1 | Complete | 2026-11-28 |
| 34. Phased BOM, UFM & Advisories | v7.0 | 1/1 | Complete | 2026-11-28 |
| 35. HPC Stores | v7.0 | 1/1 | Complete | 2026-11-28 |
| 36. Mode Selector & Input Form | v7.0 | 1/1 | Complete | 2026-11-28 |
| 37. BOM Panel & i18n | v7.0 | 1/1 | Complete | 2026-11-28 |
| 38. Topology Diagram | v7.0 | 1/1 | Complete | 2026-11-28 |
| 39. Rack Elevation | v7.0 | 1/1 | Complete | 2026-11-28 |
| 40. CSV & PDF Export | v7.0 | 1/1 | Complete | 2026-11-28 |
| 41. Documentation | v7.0 | 1/1 | Complete | 2026-11-28 |
| 42. HPC Speed Range & NIC Vendors | v7.1 | 1/1 | Complete | 2026-11-29 |
