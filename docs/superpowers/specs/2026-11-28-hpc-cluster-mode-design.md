# HPC Cluster Mode — Design

**Date:** 2026-11-28
**Status:** Approved 2026-11-28
**Decisions:** ADR-0023 (scope), ADR-0024 (composed mode), ADR-0025 (phased growth), ADR-0026 (reference catalogs)
**References:** `docs/reference/hpc-ai-hardware-catalog.md`, `docs/reference/connectors-optics-cables.md`
**Research:** `docs/research-v7.0-hpc-ai-domain.md`

## 1. Intent

Presales engineers increasingly get HPC cluster requests, on InfiniBand and on Ethernet. NetStack cannot quote them today. This mode answers the same question as the rest of the tool: *how many switches, optics, cables and appliances do I order* for an HPC cluster built on Dell + NVIDIA hardware. AI clusters come next and will extend this mode, so the input model must not block them.

## 2. Goals, non-goals, anti-goals

**Goals**
- 4th mode, "HPC Cluster", in the mode selector.
- Compute fabric sized as a fat tree (2 or 3 levels) from the switch radix, for InfiniBand (NVIDIA Quantum) or Ethernet (NVIDIA Spectrum-X, Dell Z-series).
- Optional storage fabric, sized by the same engine.
- Frontend and OOB networks sized by the existing Ethernet engine (`calculateBOM()`), composed like Converged mode.
- Phased growth: target size drives the design, the quote covers this phase, the already-deployed part is excluded (ADR-0025).
- BOM with switches, optics (switch side and NIC side), cables, and InfiniBand management appliances; topology diagram; rack elevation; CSV/PDF export; FR/EN/DE/IT.

**Non-goals (this milestone)**
- AI specifics: rail-optimized grouping, Scalable Units, dual planes, GPU node profiles. Next milestone.
- Dragonfly, other vendors (ADR-0023).
- Fiber/MPO splitter optics, co-packaged optics, power budget, NVLink scale-up. (Copper fan-out cables, twin-port to 2×, **are** in scope: see §5.3. Amended 2026-11-28 during planning.)
- Frontend at 200/400G: the existing Ethernet leaf catalog stops at 100G. That arrives with AI.

**Anti-goals** (a failure even if it "works")
- An oversubscribed compute fabric by default. The default is non-blocking 1:1.
- Counting cages as ports, or the reverse. Twin-port OSFP must be modeled explicitly.
- A quote that silently omits the frontend, OOB or InfiniBand management.
- Catalog values from reseller pages shipped without a `verified: false` flag.

## 3. Constraints

- Layering: Domain (pure TS) → Store (Zustand) → Features. No React in the domain.
- Zod v4 schemas as the single source of types; typed constraint violations, never strings.
- TDD red/green for domain functions (ADR-0016).
- Persisted input store with versioned schema (ADR-0015); derived result store.
- Existing Ethernet and FC engines are not refactored (ADR-0024). The HPC engine calls them and does not change them.
- Field naming: the existing `portsPerServerBackend` means **OOB** ports. HPC fields must use distinct names (`computeNicsPerNode`, …) to avoid confusion.

## 4. Approaches considered

1. **Composed HPC Cluster mode, one radix-driven fat-tree engine for InfiniBand and Ethernet** — chosen (ADR-0024). One engine to test, technology differences in the catalog, full cluster quote.
2. InfiniBand as a strictly parallel domain, with Ethernet HPC grafted onto the Ethernet mode. This duplicates the fat-tree math, and the per-rack ToR-pair engine fits HPC leaf groups poorly.
3. Backend fabric only. Fastest, but the quote is incomplete.

## 5. Design (decided with the user)

### 5.1 Inputs (`HPCSizingInputSchema`)

| Group | Field | Notes |
|---|---|---|
| Size | `targetNodes` | Drives levels and spines |
| | `quoteNodes` | Bought in this phase |
| | `deployedNodes` (default 0) | Brownfield (ADR-0019 logic) |
| | `spinePolicy`: `'day-one'` (default) \| `'pro-rata'` | ADR-0025 |
| Node | `computeNicsPerNode` | **Free integer**, not a preset (user decision). HPC CPU is typically 1, AI GPU 8 |
| | `computeNicSpeed` | From the NIC catalog (400G / 800G; ConnectX-8 Ethernet = 2×400G) |
| | `frontendPortsPerNode`, `oobPortsPerNode` | Fed to `calculateBOM()` |
| | `storageNicsPerNode` (default 0) | 0 = no storage fabric |
| Fabric | `fabricTech`: `'infiniband'` \| `'ethernet'` | Filters the switch catalog |
| | `leafModel`, `spineModel` | From the HPC switch catalog |
| | `blockingRatio` (default 1, i.e. 1:1) | Down:up ports per leaf |
| | `computeCableMedium` per tier (node–leaf, leaf–spine) | DAC / ACC / AOC / optics |
| Racks | `nodesPerRack`, `rackSize`, `nodeUHeight` | Same as the existing rack config |

> **Amended 2026-11-29 (v7.1, ADR-0028):** each fabric carries one `linkSpeedGbps` ∈ {100, 200, 400, 800} (`LINK_SPEEDS` in `hpc-types.ts`), replacing `computeNicSpeed`. It must be supported by the NIC mode, the leaf and the spine; the UI offers only the common speeds. Persisted v1 states migrate to store v2 keeping their models. 1.6T is not a link speed.

Validation (typed violations): `quoteNodes + deployedNodes ≤ targetNodes`; NIC speed is compatible with the switch; target exceeds the 3-level capacity; reach exceeded for the chosen cable medium.

### 5.2 Fat-tree engine (`calculateFatTree()`)

Pure function, used for the compute fabric and, when `storageNicsPerNode > 0`, for the storage fabric.

With `k` = leaf **logical** ports at the NIC speed (twin-port cages × 2, or split ports), and blocking ratio `b`:
```
down = floor(k × b / (b + 1))    # node-facing ports per leaf
up   = k − down                  # uplinks per leaf
endpoints = nodes × nicsPerNode × logicalPortsPerNic   # 1 for IB XDR, 2 for ConnectX-8 Ethernet (2×400G)
leafs     = ceil(endpoints / down)
2-level capacity = k_spine × down   (non-blocking: k²/2)
```
- `logicalPortsPerNic` comes from the NIC catalog entry for the chosen fabric technology.
- If target endpoints fit in 2 levels: `spines = max(2, ceil(leafs × up / k_spine))` (min 2, as in ADR-0011, applied **before** rounding), then **rounded up to the next divisor of `up`** (a rounding that inflates the count raises an advisory; amended 2026-11-28), so that every leaf has the same number of links to every spine. Example: 5 leafs with `up = 32` gives 3 spines (11/11/10 split, unbalanced), rounded up to 4.
- Known-good fixture (must be a test): QM9700 (k=64, 1:1), target 1,024 nodes × 1 HCA, quote 256 → 32 target leafs, 8 leafs in this phase; `day-one` = 16 spines (2 links per leaf per spine), `pro-rata` = 4 spines (8 links per leaf per spine).
- Otherwise 3 levels: standard pod construction (non-blocking capacity k³/4). The builder derives the counts and pins them with tests against the research figures.
- **Phases:** the design is computed for `targetNodes`. Quantities to buy = (deployed + quote) − deployed per element. For spines: `day-one` buys all target spines in the first quote (`deployedNodes = 0`); `pro-rata` buys only what deployed + quote needs, and adds a `HPC_RECABLING_ADVISORY` advisory.
- The output includes the fabric ratio (`down:up`) as a required field, like Ethernet oversubscription.

### 5.3 Optics and cables

- Per link, the medium comes from the tier's cable medium input.
- **Transceiver lines exist only when the medium is pluggable optics** (plus the fiber or MPO cable per link):
  - **Switch side**: a twin-port transceiver serves 2 links → `ceil(links on that switch / 2)` per switch and tier.
  - **NIC side**: 1 single-port transceiver **per NIC cage**, not per logical link (a ConnectX-8 at 2×400G uses one cage).
- **Copper (DAC / ACC / AEC)** has no transceivers. The BOM line is the cable SKU, e.g. a twin-port to 2× OSFP cable, which halves the cable count. **AOC** has its optics built in: cable line only, **one cable per link** (no sourced AOC fan-out SKU). *(Amended 2026-11-28 during planning.)*
- DAC/ACC reach is checked with reach limits from the catalog (800G passive DAC ≤ 2 m, ACC ≤ 5 m; **XDR copper is active only**, 2.5–3 m, passive < 0.7 m); violations are advisories. Figures: `docs/reference/connectors-optics-cables.md`.
- InfiniBand and Ethernet SKUs are separate catalog entries; the same accounting applies.

### 5.4 InfiniBand management

- If the fabric is InfiniBand and endpoints ≤ the catalog constant `internalSmMaxNodes` (2,000, official for QM97xx; XDR value to verify), with a managed switch model: internal subnet manager, no line item.
- Otherwise: 2 UFM appliances (HA) with their cabling. The user can force UFM.

### 5.5 Frontend and OOB

- The HPC engine maps nodes into the existing `SizingInput` (racks from `nodesPerRack`, `frontendPortsPerNode`, `oobPortsPerNode`) and calls `calculateBOM()`, the same way `converged-sizing.ts` does with `toEthernetInput()`.
- The result goes into the HPC BOM unchanged.

### 5.6 Catalog (`src/domain/catalog/hpc.ts`)

- Switch entries carry: technology, cages, logical ports per cage per speed, U height, typical power, `managed` flag, `verified` flag, source URL.
- Initial models: QM9700, QM9790 (NDR); Q3200-RA, Q3400-RA (XDR); SN5600, SN5610 (Spectrum-4); Z9864F-ON (TH5); existing Z9332F/Z9432F reused for 400G. Excluded until spec sheets exist: ~~Z9964F-ON~~ (superseded: added by the 2026-11-29 amendment below), Z9964FL-ON, SN6810/SN6800, Q3450-LD (CPO).
- Values come from `docs/reference/hpc-ai-hardware-catalog.md` (ADR-0026). `verified: true` only for ✅ rows.
- NIC entries: ConnectX-7 (400G), ConnectX-8 (800G IB / 2×400GbE).
> **Amended 2026-11-29 (v7.1, ADR-0028):** the catalog holds 20 switches and 19 NICs. Speeds 100/200/400/800G are modelled (`portsPerCage` per speed). Z9964F-ON and SN6600 (1.6T cages) are used as 128x800G because no NIC or IB port runs 1.6T (ConnectX-9 is 800G per port); mixed-speed uplinks are future work. Broadcom Thor NICs (P2100G, P1200G, P1400GD, P2200G, P1800GO) are Ethernet only. SM limits: QM8700 2048, SB7800 and QM9700 2000. Z9432F-ON is now verified; CX6DX-100 is the only unverified entry.

- Optics and cable entries per speed, with reach.
- Overridable via the JSON loader (ADR-0012).

### 5.7 Stores, UI, outputs

- `hpcInputStore` (persisted, versioned) and `hpcResultStore` (derived), same pattern as Converged.
- Mode selector: 4th button. Input page: accordion sections Size & phases / Node / Compute fabric / Storage fabric / Frontend & OOB / Racks.
- BOM panel: sections per network (compute, storage, frontend, OOB, InfiniBand management), with "to order" vs "existing" columns.
- Topology: leafs and spines of the target fabric, with existing / this phase / future visually distinct (as in ADR-0019).
- Rack elevation: compute racks with nodes **and** the frontend ToR leaf pair plus OOB switch that `calculateBOM()` places there; dedicated network racks for the compute and storage fabric leafs and spines.
- CSV/PDF export following the existing per-mode documents.

## 6. Calls made by the designer (check these)

1. The storage fabric is an optional second instance of the same engine (`storageNicsPerNode > 0`).
2. Leafs and spines sit in dedicated network racks (not ToR), since HPC leafs serve groups of nodes across racks.
3. The cable medium is chosen per tier by the user. Distance-driven automatic choice (v6.0 cable length engine) is left for later.
4. Two UFM appliances above the internal SM limit (2,000 endpoints, official for QM97xx). UFM appliances are counted without cabling, and fabric switch and UFM management ports are not on the OOB switch. UFM is not drawn in the topology.
5. Minimum 2 spines, as for Ethernet (ADR-0011).
6. Power budget is out of scope for this milestone.
7. One speed per fabric: leaf downlinks and uplinks run at the NIC speed (e.g. ConnectX-8 in Ethernet means 400G logical ports everywhere). Mixed-speed fabrics come later.
8. Frontend and OOB are sized for the nodes in this quote only (the new racks). Earlier phases already own their frontend and OOB. The frontend uses the Ethernet engine, so a quote above 16 racks raises its `SPINE_CAPACITY_EXCEEDED` violation (a frontend limit, not an HPC error), and its `DAC_DISTANCE_ADVISORY` shows on the default input.

## 7. Left to the builder

- 3-level pod counts and their tests.
- Exact Zod schema layout, store version numbers, i18n keys.
- Topology layout for large fabrics (collapsing leafs beyond a threshold).
- Catalog numbers: fill from datasheets, keep `verified: false` where only reseller data exists (research §12).
