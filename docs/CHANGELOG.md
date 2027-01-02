# Changelog

All notable changes to NetStack are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

## [7.6.0] - 2027-01-02

### Changed (bills of materials differ for existing designs)
- **Active uplinks per leaf** are all cabled, with several links per spine. Before, a leaf got one link per spine, so 4 uplinks on 2 spines gave half the cables and optics. Spines are added when the links do not split evenly or do not fit their ports.
- **G730 PODs** are 24, 24 then 32 ports per the Broadcom brief, not 8.

### Added
- Director **port blades** in the FC and converged parts lists and exports.
- **Uplink port saturation** warning when the active uplinks plus the 2 VLT links exceed the switch's 100G ports.

## [7.5.1] - 2027-01-02

### Fixed
- **French, German and Italian texts** had lost their accents and umlauts in about 200 places ("Modele de switch FC", "Rack-Groesse", "Modalita"). They are restored.
- **Wrong words:** French FC port totals said "par baie" (per rack) instead of "par fabric", and BoR was "fond de baie" (back) instead of "bas de baie" (bottom). Italian used "sovrascrizione" (overwriting) for oversubscription.

## [7.5.0] - 2027-01-02

### Changed
- **Side of the FC director ports** is now a field of the FC SAN and converged forms, shown when the switch model is a director. It is saved with each configuration, so it can differ per customer. It replaces the button of the 3D view added in 7.4.0, whose choice was kept per browser: designs start with ports at the back. Parts lists are unchanged.

## [7.4.0] - 2027-01-02

### Added
- **FC directors in the 3D rack view** (`X7-4`, `X7-8`, `X8-4`, `X8-8`) can be mounted with their ports in front or at the back, as sites differ. The button shows up when the design has directors, and the choice is remembered in the browser. Ports are at the back by default. Parts lists are unchanged.

## [7.3.1] - 2027-01-02

### Fixed
- **Switches in the 3D rack view** are mounted on the back rails with their ports towards the back, as in a real rack. Ports were drawn on the front while the cables arrived at the back. Each cable now starts on a port drawn on the switch, and bundles climb along the sides of the cabinet, so the ports stay visible. From the front, switches show their power supplies, fans and model.

## [7.3.0] - 2027-01-02

### Added
- **Rack Elevation for FC SAN** — the fourth mode now has its rack page, in 2D and 3D, with the host, storage and ISL cables of both fabrics at the back. With one server rack the switches sit in it; otherwise they fill network racks, Fabric A then Fabric B, as in converged mode. Racks that are too full are listed on the page. Quantities and exports are unchanged. Storage arrays are not drawn.

### Fixed
- **FC switch port use** in the rack drawings counts both ends of each ISL, in converged mode too.

## [7.2.0] - 2027-01-02

### Added
- **3D rack view** — a 2D / 3D switch on the Rack Elevation page (Ethernet, three-tier, converged, HPC) shows every rack of the design to scale, to turn, zoom and open one by one in front of a customer. **Back and cables** shows the open back with every cable of the parts list, coloured by use. Off by default and remembered in the browser; Three.js is loaded only when it is turned on.
- **Alerts:** `SERVER_SPEED_MISMATCH` when the server speed selected is not the one the leaf or access switch runs at, and `AOC_DISTANCE_ADVISORY` when a switch-to-switch AOC cable is longer than its reach. Both appear on screen, in the CSV and in the PDF.

### Fixed
- **Saved configurations** can no longer be erased by one that cannot be read, such as a name over 100 characters. Hidden ones show up again, and a refused save is reported. Saving works on plain http pages too.
- **Loading a configuration** refreshes the open input form, so the next click no longer restores the old values. Older configurations are completed from the defaults, not from the screen.
- **Inputs** out of range are corrected and the field shows the value used. Two fields changed quickly are both kept. A result that cannot be computed is cleared instead of staying on screen.
- **PDF** failures are reported.
- **Long lists**, such as the rack list of a large design, scroll instead of running off the screen.
- **Border leafs** are listed in the leaf-spine CSV and PDF, with the length of their cables.
- **Already deployed spines or core** are excluded from the order in converged mode too. Every mode now keeps them in the topology and rack drawings, marked as existing, instead of removing them (ADR-0019).
- **PDF diagrams** always belong to the exported design, are no longer cut off, and show the right fabric. Converged and three-tier PDFs include their diagrams. After an input change, open the Topology tab again before exporting.
- **CSV speeds** come from the switch ports, not from the server speed selected.
- **FC** parts lists include the host and storage cables. The topology draws the ISLs, which were missing.
- **Port use** of spine and core switches counts every link they receive, border leafs included.
- The converged copper alert shows its distance and limit. PDF ratios no longer print "d" instead of "≤".
- **Border leafs** use one port on each spine (core in three-tier), with their cables and optics in every output. They count in the spine number and in `SPINE_CAPACITY_EXCEEDED` (ADR-0011 amendment).
- **Copper warning** checks each switch-to-switch link with its own cable length and speed: 5 m at 100G, 2 m at 400G. It used one rack of distance and the server speed.
- **Cable lengths** over 10 m show the real length with "measure on site" instead of 10 m. Single-rack leaf-spine designs no longer list 0 m cables. Three-tier access-to-aggregation cables grow with the rack count.
- **Racks** use the catalog height of each switch (`S5296F-ON` and `Z9264F-ON` are 2U), never split a switch across two racks, and each network rack shows its own switches. In converged mode FC switches are drawn where they are counted: in the server rack when there is only one, otherwise in the network racks.
- **FC fabrics** with several switches get at least one ISL per switch, so all of them are connected (ADR-0010 amendment).
- **Storage target ports** are labelled "per array", which is how they were always sized.

### Changed
- Every dependency is at its latest version, including React Flow 13, html-to-image 2 and a security fix in glob.

### Removed
- Unused code and packages: `PlaceholderTab`, `ui/toggle`, `@hookform/resolvers`, `@radix-ui/react-toggle`, and the direct `brace-expansion` dependency.

### Quantities that change
Recheck earlier quotes that used:
- border leafs: more cables and optics, sometimes one more spine or core switch;
- `S5296F-ON` or `Z9264F-ON`: more network racks, or a new rack capacity alert;
- runs over 10 m, or a single leaf-spine rack: cable lengths;
- DAC: copper warnings appear or disappear;
- FC with many storage ports and few hosts: more ISL cables and optics.

## [7.1.0] - 2026-11-30

### Added
- **Presales reference guides** — the Reference page now shows guides per mode (what to pick and when) in FR, EN, DE and IT, written in Markdown under `src/features/reference/guides/`. Specs, reach values and spine counts come from the code catalogs and engine through `netstack` directives and `{{...}}` tokens; a test checks content and locale parity. The audit catalogs remain in `docs/reference/` for support and developers.

### Changed
- **Style C visual refresh** — glass cards, violet primary and gradient page background, light/dark tokens in `src/index.css`; KPI tiles on the BOM panels; role colour palette (leaf, spine, OOB, FC, server, cable, power) in topology, rack elevation and BOM dots; FC fabric B shown in rose; glass inputs, accordions, alerts and Reference tables.
- **PDF** — layout unchanged; the topology image is now always captured on white, whatever the theme.

## [7.0.0] - 2026-11-30

### Added
- **Reference per mode** — the Reference tab shows the documents of the active mode (Ethernet hardware, FC hardware, or both in converged); new `ethernet-hardware-catalog.md` and `fc-hardware-catalog.md`; `sourceUrl` and `verified` on every built-in Ethernet switch, cable class, FC switch and FC optic (catalog numbers unchanged).
- **PDF Sources appendix** — last page of every PDF (Ethernet, three-tier, FC, converged, HPC): one row per model, optic or cable class in the BOM with vendor, role and source link. `sources.*` keys in FR, EN, DE, IT.
- **PDF connectivity justification** — the last PDF page is now "Connectivity and sources": a table per link type (count, ports, speed, medium with fiber grade and connector, distance vs reach, reason) before the hardware sources; the Mark column and the "verified"/"check" text are removed from the PDF (the reference documents keep their marks) and replaced by a footer note. `connectivity.*` keys in FR, EN, DE, IT.
- **HPC Cluster mode** — fourth mode sizing InfiniBand or Ethernet fat-tree compute (and optional storage) fabrics for HPC/AI clusters, with a frontend/OOB network, phased growth (to order / existing / target), day-one or pro-rata spine policy, UFM appliances, cabling per tier and medium, topology, rack elevation, CSV and PDF export.
- HPC catalogs: NVIDIA QM9700, QM9790, Q3400-RA, SN5600, SN5610, Dell Z9864F-ON and Z9432F-ON (unverified), ConnectX-7 and ConnectX-8 NICs, and cable reach by medium.
- Alerts: `HPC_NODE_COUNT_EXCEEDS_TARGET`, `HPC_SWITCH_TECH_MISMATCH`, `HPC_SPEED_UNSUPPORTED`, `HPC_FABRIC_CAPACITY_EXCEEDED` (violations); `HPC_RECABLING_REQUIRED`, `HPC_REACH_EXCEEDED`, `HPC_UNVERIFIED_CATALOG`, `HPC_SPINE_ROUNDING` (advisories).
- Architecture Decision Records: ADR-0023 through ADR-0027 (HPC/AI scope, composed mode, phased growth, reference catalogs, fat-tree sizing rules).
- Reference catalogs: `docs/reference/hpc-ai-hardware-catalog.md` and `docs/reference/connectors-optics-cables.md`.
- User guide section "HPC Cluster Mode".
- **HPC v7.1** — link speed select (`linkSpeedGbps` 100/200/400/800, one speed per fabric); catalog grown to 20 switches (SB7800, QM8700, QM8790, SN2700, SN3700, SN4600C, SN4700, SN5400, SN6600, S5232F-ON, Z9264F-ON, Z9332F-ON, Z9964F-ON added) and 19 NICs (ConnectX-6/9, BlueField-3 and Broadcom Thor, Ethernet only); reach rows for 25/50/100/200G lanes.
- NIC select filtered by technology, with vendor prefix and an "unverified" suffix; link speed select limited to speeds common to NIC, leaf and spine.
- In-app **Reference** page (`#/reference`) rendering `docs/reference/*.md`.
- ADR-0028 (speed range and NIC vendors); ADR-0027 amendment (cage-aligned leaf split).
- HPC: "Cabled ports per NIC" input for multi-cage NICs (default all cages cabled).
- **HPC v7.2** — multi-plane fabrics: a "Planes" select (1, 2, 4, 8) per compute and storage fabric sizes P identical fat trees with per-plane racks; BOM shows totals and per-plane lines; topology draws plane 1 of N; blocking violation `HPC_PLANE_SPLIT_UNEVEN` when links per node do not divide by P. ADR-0029. Persisted inputs need no migration (`planes` is optional, absent means 1).
- **HPC v7.3** — rail-optimized compute fabrics: an "Architecture" select (Fat-tree or Rail-optimized) with a reference-architecture preset (DGX H100/B200, DGX GB300, NVL72 GB300 Spectrum-X), "Nodes per SU" and "SUs per rail leaf"; leafs are sized per started SU and rail, spines by the divisor rule; BOM badge, SU groups in topology and racks; blocking violation `HPC_RAIL_LEAF_LIMIT`, advisory `HPC_RAIL_PARTIAL_SU`; Q3400-RD added (unverified, 21 switches). ADR-0030. Persisted inputs need no migration (`rail` is optional, absent means fat-tree).
- **HPC v7.4** — rail core tier: rail fabrics with more than one spine radix of leafs (or a "Leafs per pod" value) get 3 levels (pods, pod spines, core) instead of `HPC_RAIL_LEAF_LIMIT`, which is replaced by the blocking violation `HPC_RAIL_POD_LIMIT`; "Leafs per pod" input (0 = automatic, capped at half the spine radix); DGX GB200 SuperPOD preset; BOM, exports, topology (Spine and Core roles, per-switch labels) and racks show the core. Leaf uplinks follow the used downlinks, so the NVL72 spine fixture changes from 4/8/16 to 4/6/12. ADR-0031 and ADR-0030 amendment. Persisted inputs need no migration (`rail.podLeafs` is optional).
- **HPC v7.5** — Dragonfly+ compute fabrics on InfiniBand: an "Architecture" option with "Leafs per group" and "Spines per group" (0 = automatic); groups of leafs and spines fully meshed inside, joined by optical global links with links per group pair; phased growth without recabling; BOM badge, Global cabling tier, topology and racks by group; blocking violation `HPC_DRAGONFLY_GROUP_LIMIT`, advisory `HPC_DRAGONFLY_SINGLE_GROUP`. ADR-0032 and ADR-0023 amendment. Persisted inputs need no migration (`dragonfly` is optional, dropped off InfiniBand).

### Fixed
- HPC leaf port split aligned to cages, so twin-port leafs no longer split a cage between node and uplink ports (QM9700 at 4:1 gives 50 down, 14 up).
- Node-to-leaf copper cable count follows the NIC cages.
- HPC store rehydrate is validated; an invalid saved profile is rejected with an alert.
- Export is disabled when the HPC BOM is empty.
- Internal subnet manager limits: QM8700 2,048 and SB7800 2,000 endpoints.

### Changed
- `hpcInputStore` bumped to version 2: v1 states keep their models and get a link speed; a mismatch shows as a violation.
- 1.6T switches (Z9964F-ON, SN6600) are sized as 128x800G; no NIC runs a 1.6T link.
- Removed the unused `mergeHPCSwitchCatalog` (ADR-0026 note). Z9432F-ON is no longer flagged unverified.

## [5.0.0] - 2026-03-19

### Added
- **Dedicated Input Page** — Full-page accordion form at `/#/input`, replacing the 320px sidebar. Sections collapse/expand with Rack Config open by default. All 3 modes get the accordion treatment: Ethernet (Rack Config / Switch Selection / Advanced), FC (Rack Config / Fabric Config / Advanced), Converged (Rack Config / Ethernet Switches / FC Fabric / Advanced).
- **URL-based navigation** — React Router (HashRouter) replaces tab-based navigation. All views are deep-linkable: `/#/` Results, `/#/input` Configure, `/#/topology` Topology, `/#/rack` Rack Elevation. Browser back/forward works across all views.
- **Nav strip** — Configure Inputs, Results, Topology, and Rack Elevation as NavLinks with active-route highlighting, replacing the old Tabs component.
- **Saved Configurations** — Save and load named input profiles persisted to localStorage. Profiles capture mode, topology, server count, and all input fields. CRUD via a slide-down ProfileManager panel accessible from the top bar folder icon (CFG-01 through CFG-06).
- **Existing Infrastructure toggles** — "Spines already deployed" (Clos) and "Core switches already deployed" (Three-Tier) brownfield toggles. BOM excludes already-deployed switches while preserving all cable quantities and oversubscription calculations (INFRA-01 through INFRA-04).
- **Unified Ethernet mode** — Spine-Leaf (Clos) and Three-Tier topologies merged into a single Ethernet mode with a topology selector dropdown. ModeSelector now shows 3 buttons: Ethernet, Fibre Channel, Converged (ETH-01 through ETH-05).
- **Three-Tier Ethernet topology** — Access / Aggregation / Core sizing with Dell Z-series switches (Z9264F-ON, Z9332F-ON, Z9432F-ON). Dedicated engine `calculateThreeTierBOM()` with 43 unit tests.
- Hardware catalog: 3 Dell Z-series switches (Z9264F-ON Aggregation, Z9332F-ON Core, Z9432F-ON Core) for Three-Tier topology.
- Architecture Decision Records: ADR-0018 through ADR-0022 (Unified Ethernet, Brownfield Toggle, Named Configurations, React Router, Accordion Input Page).
- i18n labels for all v5.0 features in EN, FR, DE, IT.

### Changed
- Mode selector reduced from 4 to 3 buttons — Three-Tier absorbed into Ethernet mode (topology selector within Ethernet).
- `inputStore` bumped to version 8 with topology field, brownfield toggle fields, and automatic migration from v6/v7.
- Brownfield post-processing in `resultStore` (not engine) — keeps `calculateBOM` / `calculateThreeTierBOM` pure.
- Standalone Three-Tier mode (stores, dedicated page, components) removed — dead code cleanup.
- `InputForm.tsx` and `SizingPage.tsx` replaced by `InputPage.tsx` + accordion components and `ResultsPage.tsx`.

## [4.0.0] - 2026-03-19

### Added
- **Three-Tier Ethernet topology** — Access / Aggregation / Core switch sizing as a fourth mode (later merged into Ethernet in v5.0).
- `calculateThreeTierBOM()` pure engine function with 43 unit tests (TDD red → green).
- Three-Tier BOM panel, topology diagram, rack elevation, and CSV / PDF export.
- Three-Tier i18n labels in EN, FR, DE, IT.
- Hardware catalog: Dell Z9264F-ON (aggregation), Z9332F-ON (core), Z9432F-ON (core).
- Architecture Decision Records through ADR-0017.

## [3.0.0] - 2026-03-18

### Added
- **Converged mode** — Unified sizing of Ethernet + Fibre Channel from a single input form. FC is optional (set HBA ports to 0 for Ethernet-only output).
- `calculateConvergedBOM()` engine composes `calculateBOM()` + `calculateFCBOM()` — zero logic duplication.
- Converged BOM panel, dual topology diagrams (Ethernet + FC), rack elevation, and CSV / PDF export.
- Converged i18n labels in EN, FR, DE, IT.

## [2.1.0] - 2026-03-18

### Added
- Progressive Web App (PWA) with offline support via vite-plugin-pwa + Workbox
- Service worker precaches all app assets for full offline functionality
- ReloadPrompt component notifies users when updates are available (i18n in all 4 languages)
- Installable from browser as standalone app (display: standalone, maskable icons)
- Release workflow (.github/workflows/release.yml) creates offline zip/tar.gz packages on tag push
- Portable offline build with relative asset paths (NETSTACK_BASE env var)

## [2.0.0] - 2026-03-18

### Added
- **Fibre Channel SAN sizing** — 9 Brocade/Broadcom switch models (G710, G720, G730, X7-4, X7-8, 7850, G820, X8-4, X8-8)
- Dual-fabric architecture — Fabric A and Fabric B sized independently, always redundant
- FC sizing engine: `calculateFCBOM()` pure function with ISL formula (7:1 Broadcom fan-in threshold)
- FC input form — HBA ports, storage targets, switch model selector, generation preference (Gen 7 64G / Gen 8 128G)
- FC BOM panel — per-fabric switch counts, ISL cables, SFP optics, POD licenses, oversubscription ratio
- FC topology diagram — dual-fabric ReactFlow canvases (Fabric A blue, Fabric B orange)
- FC CSV and PDF export with dedicated Fabric A/B sections and Protocol: FC column
- **Switch positioning** — ToR / MoR / BoR selector for Ethernet mode
- Cable length advisory adjusted by switch position
- DAC incompatibility violation for MoR/BoR with DAC cables
- Mode selector in top bar (Spine-Leaf / Fibre Channel)
- Architecture Decision Records: ADR-0009 through ADR-0016

### Changed
- Spine minimum reduced from 4 to 2 (ADR-0011)
- Export buttons moved to header — always accessible, no dedicated tab
- FC optics exported with Protocol: FC column to prevent procurement confusion

## [1.1.0] - 2026-03-18

### Added
- Per-rack server count configuration (variable density across racks)
- Explicit rack count field (not just derived from total servers)
- Frontend and backend port count per server (1-2 data ports, 0-2 storage ports)
- Active uplinks per leaf switch selector (1 to model maximum)
- Server U-height selector (1U, 2U, 4U, 8U)
- Rack capacity exceeded constraint violation (RACK_CAPACITY_EXCEEDED)
- Servers visible in rack elevation view with proportional U-height
- Spine switch model selector
- Border leaf switch model selector with configurable count

## [1.0.0] - 2026-03-17

### Added

- Pure sizing engine: `calculateBOM(SizingInput) -> NetworkBOM` with rack, leaf, spine, OOB, and cable calculations
- Hardware catalog: 5 Dell PowerSwitch models (S5248F-ON, S5232F-ON, S5224F-ON, S5212F-ON, S3248T-ON) with verified port counts and power specs
- JSON override for custom switch models at runtime via `mergeCatalog()` (fails fast on invalid entry)
- Constraint violations as typed discriminated unions: `OOB_PORT_SATURATION`, `SPINE_CAPACITY_EXCEEDED`, `DAC_DISTANCE_ADVISORY`
- Zod v4 schemas as the single source of truth for all TypeScript types (`SizingInput`, `NetworkBOM`, `ConstraintViolation`)
- Input form with live recalculation (no submit button) — results update on every keystroke
- Leaf switch model selector (S5248F-ON, S5224F-ON, S5212F-ON) with spine auto-calculated
- Cable type selector (DAC, AOC, Fiber) with per-type cable and transceiver quantities
- Bill of Materials panel with oversubscription badge (green <= 3:1, amber <= 6:1, red > 6:1)
- Switch quantities table with per-model port utilization progress bar
- Cable quantities table with VLT interconnect cables and transceiver line items for fiber
- Constraint violation alert cards (OOB saturation, spine capacity, DAC distance)
- Interactive topology diagram (@xyflow/react) with deterministic 3-tier layout (spines top, leaf pairs middle, racks bottom)
- Custom node types: leaf (blue), spine (purple), OOB (gray) with saturation border glow
- VLT interconnect edges between leaf pairs in the same rack
- Topology controls: Fit View, Reset Layout, Legend toggle
- Rack elevation view with U-slot numbering and drag-to-reorder device placement
- CSV export with UTF-8 BOM for Excel compatibility; includes switches, cables, and transceivers
- PDF report (lazy-loaded @react-pdf/renderer) with BOM summary, sizing inputs, and constraint alerts
- Print stylesheet (Ctrl+P) with clean layout — navigation controls hidden automatically
- Light/dark mode with system preference detection and localStorage persistence
- Internationalization: EN, FR, DE, IT via react-i18next with synchronous JSON imports
- Language switcher with localStorage persistence
- Responsive layout: side-by-side at 1280px+, stacked below 1280px (Tailwind xl: breakpoint)
- Zustand input store persisted to localStorage; result store derived via module-level subscription
- GitHub Pages deployment via GitHub Actions CI/CD pipeline
- Architecture Decision Records: ADR-0001 through ADR-0008
- Product Requirements Document (PRD) with all 28 v1 requirements and acceptance criteria
- User Guide with end-user documentation for all 4 tabs
