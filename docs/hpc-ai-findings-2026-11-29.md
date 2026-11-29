---
title: HPC / AI cluster networking — consolidated findings (NetStack v7.x)
date: 2026-11-29
tags: [hpc, ai, infiniband, spectrum-x, dell, nvidia, broadcom, presales, netstack, fat-tree, multi-plane]
source: NetStack repo, branches feat/hpc-cluster-mode (PR #30) and feat/hpc-multi-plane
---

# HPC / AI cluster networking — consolidated findings

All research, decisions and sizing rules gathered while building the NetStack HPC Cluster mode (v7.0, v7.1, then multi-plane in progress). Part 1 is the synthesis. Part 2 contains the full reference catalogs, research notes and ADRs, copied verbatim from the repo on 2026-11-29.

Verification marks used everywhere: ✅ official vendor document (a vendor doc on a mirror counts) · ⚠️ reseller / paper / secondary · ❌ unpublished.

---

## Part 1 — Synthesis

### 1. Scope and framing

- **Purpose:** presales quoting of the network for **AI training, AI inference, HPC and storage clusters**, at any size.
- **Vendors:**
  - switches: Dell PowerSwitch (Enterprise SONiC) and NVIDIA (InfiniBand Quantum, Spectrum-X Ethernet);
  - NICs: NVIDIA (ConnectX-6/7/8/9, BlueField-3) and Broadcom (Thor family, Ethernet only).
- **A cluster has four networks**, and the backend fabric is only one of them:
  - **compute/backend**, GPU-GPU or MPI traffic: InfiniBand or Ethernet, non-blocking;
  - **storage**: often a separate fabric, Ethernet or InfiniBand;
  - **frontend / in-band management**: Ethernet 25–400G;
  - **OOB**: 1G, physically isolated.
- **Speed range:** link speeds 100 / 200 / 400 / 800G for the compute and storage fabrics. The frontend reuses the classic Ethernet leaf-spine engine at ≤100G.
- **Generations:** all of them, brownfield included (EDR/HDR InfiniBand). Announced hardware without an official datasheet is kept but flagged as unverified.

### 2. Key hardware facts

- **No NIC runs a 1.6T link today.**
  - ConnectX-9 tops out at 800 Gb/s per port; "1.6 Tb/s" is the per-GPU aggregate.
  - ConnectX-8 C8180 runs Ethernet at 2×400G at most (no 800GbE mode), but 1×800G on InfiniBand XDR.
  - ConnectX-9 C9180 adds 1×800GbE. Broadcom Thor Ultra runs 1×800G.
- **No InfiniBand product has a 1.6T per-port link.** XDR is 800G per port; 1.6T is the capacity of the twin-port OSFP224 cage.
- **1.6T Ethernet switches** (Dell Z9964F-ON, NVIDIA SN6600; air-cooled, 64 cages, 3U) are sized as 128×800G. 1600 is cage capacity, not a link speed. Decided by the user: "switches 1.6T as 2×800G".
- **Excluded from the catalog:**
  - co-packaged-optics or liquid-cooled SN6800/SN6810-LD, SN6600-LD and Z9964FL-ON;
  - Q3200-RA (two independent 36-port switches in one chassis);
  - Z9332F-ON 2×200 (no Dell 200G mode published);
  - Broadcom P1100G (no document); N1400GD (OCP variant).
- **Catalog size:** 20 switches and 19 NICs, almost all ✅. CX6DX-100 is the only unverified NIC.
- **InfiniBand subnet manager limits** (internal SM). Beyond these, or on externally managed models (QM8790, QM9790), a UFM pair is quoted:

  | Switch | Internal SM limit (nodes) |
  |---|---|
  | QM9700 | 2000 |
  | QM8700 | 2048 |
  | SB7800 | 2000 |

- **Excluded from the reach catalog:** no 1.6T copper is published.
- **Unverified reach:** dac@50, dac@100, active-copper@25, active-copper@50, aoc@200, optics@25. A passive DAC on 50G lanes is assumed to reach 2 m.

### 3. Connectors, optics, cables — rules of thumb

- **Capacity:** cage capacity = lanes × lane speed. One cage can carry several logical ports (twin-port OSFP, breakouts), so **logical ports ≠ cages**.
- **Ends are different SKUs:**
  - switch side: a twin-port optic (finned top), one optic for 2 links;
  - NIC side: a single-port optic (flat top). ConnectX-8 does not take a twin-port DR8.
- **Link choice by distance (400/800G):**

  | Distance | Medium |
  |---|---|
  | ≤ 2 m | passive DAC |
  | ≤ 5 m | active copper (ACC) |
  | ≤ 30 m | AOC, or SR on MMF up to 50 m |
  | ≤ 500 m | DR4 on SMF |
  | ≤ 2 km | FR4 |

  XDR/1.6T has shorter copper: AEC up to 3 m, passive below 0.7 m.
- **Copper counting:** one cable per pair of cages, so cables = min(lower cages, upper cages). Node-leaf copper = min(leaf cages, NIC cages). Transceivers are counted only for optics.
- **Splitter cables** (1 switch cage to 2 NICs) save one optic per pair. The quote must state which cabling option it assumes.

### 4. Sizing model (fat tree / Clos, ADR-0027)

- **Leaf split:** `down = floor(k·b/(b+1))`, rounded down to a multiple of the ports-per-cage so the tiers never share a cage, then `up = k − down`. Examples with 64 ports: 32/32 at 1:1; QM9700 at 4:1 gives 50/14.
- **Upper tier:** the smallest divisor of the uplinks per lower switch that is at least `ceil(lowerCount·uplinks/upperRadix)`. The minimum of 2 spines is applied before rounding. The `HPC_SPINE_ROUNDING` advisory fires when the count is inflated.
- **Levels:**
  - 2 levels when `endpoints ≤ spineRadix·down`;
  - otherwise 3 levels, up to `spineRadix·floor(spineRadix/2)·down`;
  - beyond that, `HPC_FABRIC_CAPACITY_EXCEEDED`.
- **3 levels:** `leafsPerPod = floor(spineRadix/2)`, `pods = ceil(leafs/leafsPerPod)`, `aggregations = pods·up`.
- **Phased growth (ADR-0025):** each quote shows target / existing / to order, where to order = built(after) − built(before) on the target structure. Spine policies:
  - **day-one:** all spines bought in the first phase;
  - **pro-rata:** spines bought as the cluster grows, with the `HPC_RECABLING_REQUIRED` advisory.
- **Endpoints:** `nodes × nicsPerNode × cabledCages × linksPerCage(speed)`. All NIC cages are cabled by default; the number of cabled ports per NIC is configurable.
- **One link speed per fabric:** the NIC, leaf and spine run the same speed. Mixed speeds (for example 400G down, 800G up) are future work.
- **Reference fixture:** QM9700 at 1:1, 1024 target nodes, 256 quoted. Target 32 leafs and 16 spines; 8 leafs to order this phase.

### 5. Multi-plane fabrics (ADR-0029, in progress)

- **Definition:** each node's links are spread over P identical, independent fabrics. P ∈ {1, 2, 4, 8}; 1 is today's behaviour.
- **What vendors publish:**
  - ConnectX-8 on Spectrum-X runs 1, 2 or 4 planes, with software (`swplb`) or hardware (`hwplb`) load balancing. hwplb needs ConnectX-8 or ConnectX-9, and RA 2.3 recommends it. ✅
  - Dual plane on 800G NICs (2×400G, one link per plane) appears in the HGX and NVL72 RAs. GB300 NVL72 recommends dual plane, so the fabric has no single point of failure. ✅
  - 4 planes × 200G comes from an arXiv paper only. ⚠️
  - ConnectX-9: 1, 2 or 4 planes, per-plane speed not stated. ⚠️
  - BlueField-3: single plane only. ✅
  - InfiniBand multi-plane, Broadcom planes and 8 planes have no vendor document. ❌ 8 planes is a sizing allowance only.
- **Model (multiplier):**
  - one plane is sized with 1/P of the links, then switches, UFM and the switch-tier cabling are multiplied by P;
  - the internal-SM vs UFM rule applies per plane, since each InfiniBand plane is its own subnet;
  - NIC-side optics and copper are counted per physical cage, never per plane;
  - if the links don't divide evenly over the planes, the `HPC_PLANE_SPLIT_UNEVEN` violation blocks sizing; the engine never rounds.
- **Effect on large clusters:** planes keep them 2-level. Example: 8 NICs × 1024 nodes needs 3 levels on 1 plane, but stays 2-level on 4 planes.
- **Effect on the subnet manager:** the UFM pair can disappear. Example: CX-8 at 2×400G with 1024 nodes gives 2048 endpoints on one plane, which needs UFM, but 1024 per plane on 2 planes, which the internal SM handles.

### 6. Presales pitfalls

1. **Cages vs logical ports:** confusing the two doubles or halves the switch count.
2. **ConnectX-8 on Ethernet is 2×400G:** it doubles the leaf ports compared with InfiniBand XDR 1×800G.
3. **Dual-port NICs:** cabling only one port of a 2-port card halves the fabric. Quote what is actually cabled.
4. **Reach:** passive DAC at 800G beyond 2 m fails, and MMF is not used on XDR.
5. **Oversubscription:** the Ethernet habit of 3:1 does not apply to an AI backend; it must be 1:1.
6. **Missing networks:** storage, frontend and OOB are easy to forget.
7. **Missing subnet manager:** large InfiniBand fabrics need UFM, and externally managed switches always need a UFM pair.
8. **Not yet GA:** be careful quoting hardware that has not shipped (for example Z9964F-ON, 2H26).
9. **Catalog rot:** a new generation arrives roughly every 18 months, so every figure keeps its source and ✅/⚠️ mark.

### 7. Architecture roadmap (user decisions)

- **Cluster types and sizes:** all four types, every size, every architecture. Each architecture affects the BOM, cabling, topology and racks.
- **Order:**
  1. **Multi-plane** (in progress);
  2. **Rail-optimized**, sized from NVIDIA's published RAs:
     - NIC n of each node goes to leaf n (rail n);
     - DGX H100 SU = 32 nodes, 8 leafs;
     - GB200 SLG = 8 leafs + 6 spines;
     - GB300 NVL72 SU = 18 trays, dual plane;
  3. **Dragonfly+**.
- **Out of scope for now:**
  - heterogeneous planes, or adding planes in a later phase;
  - SHARP and routing settings;
  - UFM and management-port cabling;
  - co-packaged optics.

### 8. Standards and trends

- **Ultra Ethernet (UEC) 1.0**, June 2025: new transport, packet spraying. No BOM change yet.
- **IEEE 802.3dj (1.6TbE):** expected in 2026.
- **Co-packaged optics** (Spectrum-6, Spectrum-X Photonics): removes the pluggable optics from the BOM.

### 9. Decision log (ADRs)

| ADR | Decision |
|---|---|
| 0023 | HPC/AI scope: Dell + NVIDIA, later widened to Broadcom NICs |
| 0024 | HPC Cluster is a composed mode: compute + storage + frontend/OOB, parallel domain, existing engines untouched |
| 0025 | Phased growth: target / existing / to order, spine policies day-one and pro-rata |
| 0026 | Two reference catalogs, kept as documents, are the source of the app catalog (✅ means `verified: true`) |
| 0027 | Fat-tree sizing rules; amendment for the cage-aligned leaf split |
| 0028 | Speed range 100–800G, 1.6T sized as 2×800G, Broadcom NICs, unverified policy |
| 0029 | Multi-plane fabrics: multiplier model, UFM per plane, NIC optics per cage |

Implementation rulings worth remembering:
- **Saved inputs are validated** (saved state and loaded profiles). An invalid profile is rejected, not silently replaced by defaults.
- **Migrating an old saved input only sets the link speed.** Hardware models are never rewritten silently; a mismatch is shown as a violation instead.
- **All NIC cages are cabled by default.** "Cabled ports per NIC" makes this configurable.
- **Known limits:**
  - the copper `min()` rule can undercount by a few cables on odd designs (it is a lower bound);
  - DR4 at 500 m is not flagged;
  - a fiber breakout is counted as one cable per link.

### 10. Open questions

- Per-plane speeds on ConnectX-9; vendor sources for multi-plane on InfiniBand and on Broadcom.
- ConnectX-9 C9220/C9210 ports (TBD on NVIDIA's page); ConnectX-7 speeds per OPN.
- SN6800 port count (the docs say 2048×200G, a blog says 512×800G).
- Typical power of the Z9964F-ON; Dell order codes for resold NVIDIA switches and LinkX parts.
- Mixed-speed uplinks; the UFM sizing rule beyond the HA pair.

---

## Part 2 — Full reference (verbatim copies from the repo)


---

> Source: `docs/reference/hpc-ai-hardware-catalog.md`

## Reference — HPC / AI Hardware Catalog (Dell + NVIDIA)

**Purpose:** quick reference for presales, and source of truth for the app catalog (`src/domain/catalog/hpc.ts`).
**Updated:** 2026-11-29
**Verification column:**
- ✅ means the figure comes from an official vendor document (NVIDIA docs, Dell spec sheet or quick reference guide, Broadcom product brief). A vendor-authored PDF retrieved from a mirror counts as ✅ (both URLs cited; see ADR-0028).
- ⚠️ means it comes only from an OEM or reseller page.
- ❌ means no spec is published yet.

Connectors, optics and cables are covered in the companion reference: `connectors-optics-cables.md`.

---

### 1. NVIDIA InfiniBand switches

| Model | Gen | Logical ports | Cages | U | Throughput | Typical power | Max power | SM | ✔ |
|---|---|---|---|---|---|---|---|---|---|
| QM9700 | NDR | 64×400G (128×200G split) | 32 OSFP (twin-port) | 1U | 51.2 Tb/s | 720 W (passive) | 1,660 W (active cables) | Internal, **up to 2,000 nodes** | ✅ |
| QM9790 | NDR | 64×400G | 32 OSFP | 1U | 51.2 Tb/s | 720 W | 1,660 W | External (UFM) | ✅ |
| Q3200-RA | XDR | 72×800G (2 independent switches × 36) | 36 OSFP224 | 2U | — | 862 W (passive) | 3,486 W (active) | *(verify)* | ✅ |
| Q3400-RA | XDR | 144×800G | 72 OSFP224 (twin-port) | 4U | 115.2 Tb/s | 2,900 W (passive) | 7,000 W (active) | *(verify)* | ✅ |
| SB7800 | EDR | 36×100G | 36 QSFP28 | 1U | 7.2 Tb/s | 136 W (passive, ATIS) | 203.5 W (manual, ⚠️ third-party copy) | Internal, **up to 2k nodes** | ✅ (legacy, lifecycle not confirmed) |
| QM8700 | HDR | 40×200G (80×100G HDR100 split, per-port) | 40 QSFP56 | 1U | 16 Tb/s | 274 W (ATIS, NVIDIA product page) | — | Internal, **up to 2,048 nodes** | ✅ (NVIDIA reports EoL: ⚠️) |
| QM8790 | HDR | same as QM8700 | 40 QSFP56 | 1U | 16 Tb/s | not published | — | External (UFM) | ✅ (EoL ⚠️) |
| Q3450-LD | XDR, CPO | 144×800G | Co-packaged optics | — | 115.2 Tb/s | — | — | — | ⚠️ liquid-cooled; NVIDIA planned early 2026 |

Notes:
- Q3200-RA is not offered in the NetStack catalog: it is two independent 36-port switches in one chassis, not one 72-port fabric switch, so the radix-based fat-tree sizing does not apply.
- The power gap between passive and active cabling is large (Q3400: 2.9 kW → 7 kW). The cabling choice changes the power budget.
- Liquid-cooled and 48 VDC bus-bar variants exist with other ratings. Do not mix them with the -RA air-cooled models.
- The ~2,000-node internal SM limit is official (QM97xx manual). No official UFM node limit was found.
- QM9700 also runs 128×200G (two 200G per 400G port half) per the existing manual; Dell's quick reference lists 200G as 128 ports for the QM9700/9790.
- **No InfiniBand product has a true 1.6T per-port link.** XDR is 800G per port. "1.6T" on Q3400-RA is the twin-port OSFP224 cage (2×800G). Dell's quick reference lists a 400G split (288 ports on Q3400-RA) but its IB page extracted with misaligned columns, so that split is ⚠️ and kept out of the catalog.
- SB7800 power: 136 W typical is on the NVIDIA product brief (✅); 203.5 W maximum comes from a mirrored copy of the manual (⚠️).

### 2. NVIDIA Spectrum-X Ethernet switches

| Model | ASIC | Ports | U | Throughput | Typical power | PSU | Airflow | ✔ |
|---|---|---|---|---|---|---|---|---|
| SN5600 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 940 W (passive) | 2 (1+1) | C2P | ✅ |
| SN5610 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 900 W (passive), 2.08 kW (64 optics) | 4 (2+2) | C2P (Lenovo says reverse only) | ✅ / ⚠️ airflow |
| SN2700 | Spectrum | 32×100G QSFP28 (10/25/40/50/56/100GbE per port) | 1U | 3.2 Tb/s | 130 W (passive, ATIS) | 2 (1+1) | — | ✅ (legacy) |
| SN3700 | Spectrum-2 | 32×200G QSFP56 (10/25/40/50/100/200GbE per port) | 1U | 6.4 Tb/s | 250 W | — | — | ✅ (NVIDIA docs list 6.4 Tb/s only in the brochure: ⚠️ throughput) |
| SN4600C | Spectrum-3 | 64×100G QSFP28 (1/10/25/40/50/100GbE) | 2U | 6.4 Tb/s | 466 W (passive, ATIS) | — | — | ✅ |
| SN4700 | Spectrum-3 | 32×400G QSFP-DD (1–400GbE per port); Dell: 200G=64, 100G=128 via breakout | 1U | 12.8 Tb/s | 630 W (passive, ATIS) | 1+1 | — | ✅ |
| SN5400 | Spectrum-4 | 64×400G QSFP56-DD + 2 SFP28; Dell: 200G=128, 100G=256 via breakout | 2U | 25.6 Tb/s | 670 W (passive, ATIS) | 1+1 | — | ✅ |
| SN5600 / SN5610 (extra speeds) | Spectrum-4 | Dell: 800G=64 OSFP112, 400G=128, 200G=256, 100G=256 via breakout | 2U | 51.2 Tb/s | see above | — | — | ✅ (Dell quick reference) |
| **SN6600** | Spectrum-6, air | 64 OSFP (IHS) cages; 128×800G, 256×400G, 512×200G, 512+2×100G (NVIDIA); Dell also lists **64×1.6TbE (OSFP224)** | 3U (5.25 in) | 102.4 Tb/s | 3.94 kW (FRO optics), 3.2 kW (TRO); Dell guide lists 1,800 W normal | 4 AC (200–240 VAC) | air, port-side intake | ✅ (1.6T port count from Dell guide; NVIDIA docs list up to 800GbE) |
| SN6600-LD | Spectrum-6, liquid | 64 OSFP RHS cages, same port counts | 2U (3.43 in) | 102.4 Tb/s | 3.3 kW (FRO), 2.79 kW (TRO) | 48 VDC busbar | liquid | ✅ not in catalog (liquid) |
| SN6810-LD | Spectrum-6, CPO | 128 MMC-16 ports: 128×800G, 256×400G, 512×200G, 512+2×100G | 2U (87 mm) | 102.4 Tb/s | 1.96 kW typ, 2.2 kW max | 48 VDC busbar | liquid | ✅ not in catalog (CPO, liquid) |
| SN6800-LD | Spectrum-6 ×4, CPO | 512 MMC-16: 2048×200G, 2048+8×100G (NVIDIA); NVIDIA blog says 512×800G | 5U (220 mm) | 409.6 Tb/s | 8.3 kW typ, 10.5 kW max | 48 VDC busbar | liquid | ✅ not in catalog (4-ASIC chassis, CPO, liquid; port count sources differ) |

### 3. Dell PowerSwitch (Enterprise SONiC)

| Model | ASIC | Ports | U | Typical power | Max | Status | ✔ |
|---|---|---|---|---|---|---|---|
| S5232F-ON | Trident3-X7 | 32×100G QSFP28 | 1U | 360 W | 635 W | Shipping | ✅ (Dell quick reference) |
| Z9264F-ON | — (Dell sheet does not name it) | 64×100G QSFP28 + 2 SFP+ | 2U | 340 W | 750 W | Shipping | ✅ (Dell spec sheet, mirrored) |
| Z9332F-ON | — | 32×400G QSFP56-DD (+2 SFP+); 100G ×4 per cage; **no 200G mode published** | 1U | 1,004 W (install guide) / 900 W (spec sheet) | 1,244.86 W (install guide) / 1,500 W (spec sheet) | Shipping | ✅ (Dell docs disagree on power; 200G ❌) |
| Z9432F-ON | Trident4-X11 | 32×400G QSFP-DD; 200G=64, 100G=128 via breakout | 1U | 900 W | 1,404 W | Shipping | ✅ (Dell quick reference; was ⚠️) |
| Z9864F-ON | Tomahawk 5, 51.2 Tb/s | 64×800G **OSFP112**; breakout to 100/200/400G, max 320 ports; + 2×SFP+ | 2U | 1,500 W (DAC, 100% load) | 2,848 W utilized | Shipping | ✅ |
| **Z9964F-ON** | Tomahawk 6, 102.4 Tb/s | 64×1.6TbE **OSFP224**; 800G=128, 400G=256, 200G=512, 100G=512 via breakout; + 2 SFP+ | **3U** (EIA) | ❌ not published | 4,987 W | GA 2H26 (announced) | ✅ (Dell quick reference June 2026, v2.1) |
| Z9964FL-ON | Tomahawk 6 | same port counts, DLC 85% | 2U (ORv3) | ❌ | 4,207 W | GA 2H26 | ✅ not in catalog (liquid, busbar) |

Notes:
- Z9432F-ON is ✅ from Dell's quick reference (it was ⚠️ before). SW support varies by OS (Dell guide: port counts are hardware-supportable modes).
- Z9864F-ON: Dell's spec sheet says OSFP112. The SONiC 4.4 matrix says QSFP112-DD. Use the spec sheet.
- Z9864F-ON claim: up to 8K GPUs in a 2-tier 400G fabric. This matches k=128 at 400G: 128²/2 = 8,192.
- Z9964F-ON: the figures come from Dell's Networking Quick Reference Guide (June 2026). No stand-alone Z9964F-ON spec sheet was reachable (Dell PDFs return 403 to scripted fetches). Typical power is unpublished.
- Z9864F-ON at 100G: Dell lists 320 ports in total, which does not divide evenly over 64 cages, so the 100G per-cage count is left blank (⚠️) in the machine table.
- Z9332F-ON: Dell's docs list 400/100/40/25/10G breakouts, not 200G. A 2×200 mode is not confirmed.

### 4. NVIDIA NICs (adapters)

| Card | Ports / cage | IB mode | Ethernet mode | Host | ✔ |
|---|---|---|---|---|---|
| ConnectX-7 MCX75310 | 1× OSFP | NDR 400G (or NDR200) | 400GbE / 200GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-7 MCX715105 | 1× QSFP112 | NDR 400G | 400GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-7 MCX755106 | 2× QSFP112 | NDR200 200G | 2×200GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-8 C8180 | 1× OSFP (single-cage) | **XDR 800G** (default) | **2×400GbE** | PCIe 6.0 x16 (up to 48 lanes) | ✅ |
| ConnectX-8 C8240 | 2× QSFP112 | NDR 400 (1 or 2 ports); XDR Lite 400 | 2×400GbE (default), 8×100GbE (4 per cage) | PCIe 6.0 x16 | ✅ (user manual) |
| ConnectX-8 C8220 | 2× QSFP112 | NDR200 (2 ports) or 1×NDR400 across both cages | 2×200GbE (default) or 1×400GbE across both cages | PCIe 5.0 x16 | ✅ (user manual) |
| ConnectX-8 C8180 (extra modes) | 1× OSFP | 1×800 XDR, 1 or 2×400 (NDR / XDR Lite) | 2×400GbE, 4×200GbE, 8×100GbE (no 800GbE mode) | PCIe 6.0 x16 | ✅ |
| ConnectX-9 C9180 | 1× OSFP224 | 1×800 XDR, 2×400 (NDR / XDR Lite), 1×400 | **1×800GbE** (default), 2×400, 4×200, 8×100 | PCIe 6.0 x16 | ✅ (datasheet, port-config page) |
| ConnectX-9 C9240 | 2× QSFP112 | 1 or 2×NDR / XDR Lite 400 | 2×400GbE (default), 2×200GbE, 8×100GbE (4 per module), 1×200GbE | PCIe 6.0 x16 | ✅ (port configurations page) |
| ConnectX-9 C9220 | 2× QSFP112 | 400G | 400G | PCIe 5.0 x16 | ⚠️ speed list not published per port |
| ConnectX-9 C9210 | 2× QSFP112 | 200G | 200G | PCIe 4.0 x16 | ⚠️ |
| ConnectX-6 VPI MCX653105A-HDAT | 1× QSFP56 | HDR 200, HDR100 | 200GbE, 100GbE | PCIe 3.0/4.0 x16 | ✅ |
| ConnectX-6 VPI MCX653106A-HDAT | 2× QSFP56 | HDR 200, HDR100 | 200GbE, 100GbE | PCIe 3.0/4.0 x16 | ✅ |
| ConnectX-6 VPI MCX653106A-ECAT | 2× QSFP56 | HDR100 | 100GbE | PCIe 3.0/4.0 x16 | ✅ |
| ConnectX-6 Dx MCX623106AN-CDAT | 2× QSFP56 | — | 100GbE | PCIe 3.0/4.0 x16 | ⚠️ (PNY linecard only) |
| BlueField-3 B3140H | 1× QSFP112 | NDR 400, NDR200, HDR… | 400/200/100GbE | PCIe 5.0 x16 | ✅ (SuperNIC) |
| BlueField-3 B3220 | 2× QSFP112 | NDR200, HDR… | 200/100GbE | PCIe 5.0 x16 | ✅ (DPU) |
| BlueField-3 B3240 | 2× QSFP112 | NDR 400, NDR200… | 400/200/100GbE | PCIe 5.0 x16 | ✅ (DPU) |

**Key finding: no NIC has a 1.6T link.** ConnectX-9's official datasheet gives 800 Gb/s as the maximum per port. The "1.6 Tb/s" is the per-GPU aggregate (Rubin) across two such links. So 1600G is a switch-to-switch speed only.

#### 4b. Broadcom Ethernet NICs (Ethernet only)

| Card | Controller | Cages | Ethernet speeds | Host | ✔ |
|---|---|---|---|---|---|
| P2100G (BCM957508-P2100G) | Thor | 2× QSFP56 | 2×100GbE (also 50/25/10G) | PCIe 4.0 x16 | ✅ |
| P1200G (BCM957508-P1200G) | Thor | 1× QSFP56 | 1×200GbE | PCIe 4.0 x16 | ✅ (name table only) |
| P1400GD (BCM957608-P1400GDF00) | Thor2 | 1× QSFP112-DD | 1× 400/200/100/50/25GbE | PCIe 5.0 x16 | ✅ |
| P2200G (BCM957608-P2200GQF00) | Thor2 | 2× QSFP112 | 2× 200/100/50/25GbE, or 1×400GbE across both | PCIe 5.0 x16 | ✅ |
| P1800GO (BCM957708-P1800GOF02) | Thor Ultra | 1× OSFP-RHS | 1× 800/400/200/100/50/25GbE | PCIe 6.0 x16 | ✅ (brief dated 2026-03-13, lifecycle Active) |

Excluded: P1100G (no source found), N1400GD (OCP variant of P1400GD, brief not read).

Consequences for sizing (`logicalPortsPerNic`):
- C8180 in InfiniBand counts as 1 link at 800G. In Ethernet it counts as 2 links at 400G, but still one cage and one NIC-side optic.
- ConnectX-8 does **not** take a twin-port DR8 optic. Use a single-port RHS OSFP module.

### 5. GPU node and rack platforms (inputs, not BOM lines)

| Platform | Backend NICs | Frontend | Notes | ✔ |
|---|---|---|---|---|
| HGX B300 | 8× ConnectX-8 (1:1 GPU), ~6.4 Tb/s per node | 1–2 BlueField-3 | | ✅ (NVIDIA RA) |
| HGX B200 | ConnectX-7 400G (count not confirmed, likely 8) | BlueField-3 | | ⚠️ |
| GB300 NVL72 | 18 trays × 4 ConnectX-8 | 2×SN5600 per rack (CPU + storage), 2×400G per node | rack up to 142 kW, ~85% liquid; OOB 3×1G per tray | ✅ / ⚠️ ports per CX-8 |
| HPC CPU node | 1 HCA (user-confirmed) | 1–2 Ethernet | | user |

### 5b. Machine summary (transcribed by the catalog implementer)

Decision (coordinator, 2026-11-29): one link speed per fabric. 1.6T switches are used as 800G (and slower breakouts); **1600 is cage capacity only, never a link speed**, so it is not in any portsPerCage. Mixed-speed uplinks are future work. Blank = not sourced (do not invent). `verified` is true only for ✅.

#### Switches

| model | vendor | tech | cages | portsPerCage (speed:links) | laneGbps | U | verified | source URL |
|---|---|---|---|---|---|---|---|---|
| SB7800 | nvidia | infiniband | 36 QSFP28 | 100:1 | 25 | 1 | true | https://network.nvidia.com/files/doc-2020/pb-sb7800.pdf |
| QM8700 | nvidia | infiniband | 40 QSFP56 | 200:1, 100:2 | 50 | 1 | true | https://networking-docs.nvidia.com/qm87xx/public-view (manual PDF: https://docs.nvidia.com/networking/display/qm87xx-1u-hdr-200gb-s-infiniband-switch-systems-user-manual.pdf) |
| QM8790 | nvidia | infiniband | 40 QSFP56 | 200:1, 100:2 | 50 | 1 | true | same as QM8700 |
| QM9700 | nvidia | infiniband | 32 OSFP | 400:2, 200:4 | 100 | 1 | true | https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications |
| QM9790 | nvidia | infiniband | 32 OSFP | 400:2, 200:4 | 100 | 1 | true | same |
| Q3400-RA | nvidia | infiniband | 72 OSFP224 | 800:2 | 200 | 4 | true | https://networking-docs.nvidia.com/xdrswitcheshw/1.6/specifications |
| SN2700 | nvidia | ethernet | 32 QSFP28 | 100:1 | 25 | 1 | true | https://networking-docs.nvidia.com/sn2000hw/latest/specifications |
| SN3700 | nvidia | ethernet | 32 QSFP56 | 200:1, 100:1 | 50 | 1 | true | https://networking-docs.nvidia.com/sn3000hw/specifications |
| SN4600C | nvidia | ethernet | 64 QSFP28 | 100:1 | 25 | 2 | true | https://networking-docs.nvidia.com/sn4000hw/specifications |
| SN4700 | nvidia | ethernet | 32 QSFP-DD | 400:1, 200:2, 100:4 | 50 | 1 | true | https://networking-docs.nvidia.com/sn4000hw/specifications ; breakouts: Dell guide |
| SN5400 | nvidia | ethernet | 64 QSFP56-DD | 400:1, 200:2, 100:4 | 50 | 2 | true | https://networking-docs.nvidia.com/sn5000hw/specifications ; breakouts: Dell guide |
| SN5600 | nvidia | ethernet | 64 OSFP | 800:1, 400:2, 200:4, 100:4 | 100 | 2 | true | https://networking-docs.nvidia.com/sn5000hw/specifications ; breakouts: Dell guide |
| SN5610 | nvidia | ethernet | 64 OSFP | 800:1, 400:2, 200:4, 100:4 | 100 | 2 | true | same |
| SN6600 | nvidia | ethernet | 64 OSFP (IHS) | 800:2, 400:4, 200:8, 100:8 | 200 | 3 | true | https://networking-docs.nvidia.com/sn6000hw/introduction ; https://networking-docs.nvidia.com/sn6000hw/specifications |
| S5232F-ON | dell | ethernet | 32 QSFP28 | 100:1 | 25 | 1 | true | Dell guide |
| Z9264F-ON | dell | ethernet | 64 QSFP28 | 100:1 | 25 | 2 | true | https://www.delltechnologies.com/asset/en-vn/products/networking/technical-support/dell-emc-networking-z9264-on-spec-sheet.pdf (mirror: https://andovercg.com/datasheets/dell-emc-networking-z9264-on-spec-sheet.pdf) |
| Z9332F-ON | dell | ethernet | 32 QSFP56-DD | 400:1, 100:4 | 50 | 1 | true | https://dl.dell.com/content/manual52104333-dell-emc-powerswitch-z9332f-on-installation-guide-march-2022.pdf |
| Z9432F-ON | dell | ethernet | 32 QSFP-DD | 400:1, 200:2, 100:4 | 50 | 1 | true | Dell guide |
| Z9864F-ON | dell | ethernet | 64 OSFP112 | 800:1, 400:2, 200:4 (100 blank: Dell lists 320 total) | 100 | 2 | true | https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/dell-powerswitch-z9864f-on-spec-sheet.pdf ; breakouts: Dell guide |
| Z9964F-ON | dell | ethernet | 64 OSFP224 | 800:2, 400:4, 200:8, 100:8 | 200 | 3 | true | Dell guide |

Dell guide = Dell Networking Quick Reference Guide, June 2026, v2.1 (Dell-authored; fetched from the CDW mirror): https://webobjects2.cdw.com/is/content/CDW/cdw/on-domain-ca/brand/dell-technologies/july-2026/aug-2026-dell-networking-spec-sheet.pdf (Dell-hosted copy: https://delltechnologies.com/asset/en-au/products/networking/selling-competitive/dell-networking-quick-reference-guide.pdf, not reachable in this session; Dell PDFs need a browser User-Agent). Lane speed for the 25G/50G/100G/200G column is the native electrical lane of the cage (QSFP28 4x25, QSFP56 4x50, QSFP-DD 8x50, OSFP112 8x100, OSFP224 8x200); the vendor docs name the cage, the lane count is standard (std).

Excluded from the machine table (documented above, not catalog candidates):
- Liquid-cooled or CPO or 48 VDC busbar: SN6600-LD, SN6810-LD (MMC-16 co-packaged optics, no pluggable transceivers), SN6800-LD (4-ASIC chassis), Z9964FL-ON, Q3450-LD.
- Q3200-RA (two independent 36-port switches).
- SN6600 is air-cooled and the only NVIDIA 1.6T-cage switch in the catalog; Z9964F-ON is the Dell one.
- Z9332F-ON 2×200 breakout: not published by Dell (rejected).
- Q3400-RA 400G split: Dell IB table columns misaligned (⚠️, not used).

#### NICs

| model | vendor | cages | modes per tech (speed:linksPerCage) | host | verified | source URL |
|---|---|---|---|---|---|---|
| ConnectX-6 VPI MCX653105A-HDAT | nvidia | 1 QSFP56 | IB 200:1, 100:1; ETH 200:1, 100:1 | PCIe 3.0/4.0 x16 | true | https://networking-docs.nvidia.com/connectx6vpihw/introduction |
| ConnectX-6 VPI MCX653106A-HDAT | nvidia | 2 QSFP56 | IB 200:1, 100:1; ETH 200:1, 100:1 | PCIe 3.0/4.0 x16 | true | same |
| ConnectX-6 Dx MCX623106AN-CDAT | nvidia | 2 QSFP56 | ETH 100:1 | PCIe 3.0/4.0 x16 | false | https://pnypartners.com/wp-content/uploads/NVIDIA-Networking-DPU-and-ConnectX-6-SmartNIC-Linecard.pdf |
| ConnectX-7 MCX75310AAS-NEAT | nvidia | 1 OSFP | IB 400:1, 200:1; ETH 400:1, 200:1 | PCIe 5.0 x16 | true | https://networking-docs.nvidia.com/connectx7hw/Introduction |
| ConnectX-7 MCX715105AS-WEAT | nvidia | 1 QSFP112 | IB 400:1; ETH 400:1 | PCIe 5.0 x16 | true | same |
| ConnectX-7 MCX755106AS-HEAT | nvidia | 2 QSFP112 | IB 200:1; ETH 200:1 | PCIe 5.0 x16 | true | same |
| ConnectX-8 C8180 | nvidia | 1 OSFP | IB 800:1, 400:2; ETH 400:2, 200:4, 100:8 | PCIe 6.0 x16 | true | https://docs.nvidia.com/networking/display/nvidia-connectx-8-supernic-user-manual.pdf |
| ConnectX-8 C8240 | nvidia | 2 QSFP112 | IB 400:1; ETH 400:1, 100:4 | PCIe 6.0 x16 | true | same |
| ConnectX-8 C8220 | nvidia | 2 QSFP112 | IB 200:1; ETH 200:1 | PCIe 5.0 x16 | true | same |
| ConnectX-9 C9180 | nvidia | 1 OSFP224 | IB 800:1, 400:2; ETH 800:1, 400:2, 200:4, 100:8 | PCIe 6.0 x16 | true | https://networking-docs.nvidia.com/connectx9hw ; https://networking-docs.nvidia.com/connectx9hw/Port+Configurations |
| ConnectX-9 C9240 | nvidia | 2 QSFP112 | IB 400:1; ETH 400:1, 200:1, 100:4 | PCIe 6.0 x16 | true | https://networking-docs.nvidia.com/connectx9hw/Port+Configurations |
| BlueField-3 B3140H | nvidia | 1 QSFP112 | IB 400:1, 200:1, 100:1; ETH 400:1, 200:1, 100:1 | PCIe 5.0 x16 | true | https://networking-docs.nvidia.com/bf3dpu/specifications |
| BlueField-3 B3220 | nvidia | 2 QSFP112 | IB 200:1, 100:1; ETH 200:1, 100:1 | PCIe 5.0 x16 | true | same |
| BlueField-3 B3240 | nvidia | 2 QSFP112 | IB 400:1, 200:1, 100:1; ETH 400:1, 200:1, 100:1 | PCIe 5.0 x16 | true | same |
| Thor P2100G | broadcom | 2 QSFP56 | ETH 100:1 | PCIe 4.0 x16 | true | https://docs.broadcom.com/doc/NetXtreme-E-PCIENIC-SG |
| Thor P1200G | broadcom | 1 QSFP56 | ETH 200:1 | PCIe 4.0 x16 | true | same |
| Thor2 P1400GD | broadcom | 1 QSFP112-DD | ETH 400:1, 200:1, 100:1 | PCIe 5.0 x16 | true | same |
| Thor2 P2200G | broadcom | 2 QSFP112 | ETH 200:1, 100:1 | PCIe 5.0 x16 | true | same |
| Thor Ultra P1800GO | broadcom | 1 OSFP-RHS | ETH 800:1, 400:1, 200:1, 100:1 | PCIe 6.0 x16 | true | https://docs.broadcom.com/doc/57708-PB |

NIC notes:
- ConnectX-7 per-OPN speeds: NVIDIA's page gives speeds by card category (see section 4), not by OPN. The three rows above match the existing ✅ rows by category; the Ethernet-only dual QSFP112 OPNs (MCX713106) are excluded because per-OPN speeds are not published.
- A 400G mode that spans both cages of a dual-cage card (C8220, P2200G) is not a per-cage mode and is omitted.
- C9240: from NVIDIA's port configurations page (Ethernet 2×400, 2×200, 1×200, 8×100 with 4 per module; IB 1 or 2×400). C9220/C9210 are listed as TBD there, so they are not added.
- Excluded: Broadcom P1100G (no document found), N1400GD (OCP variant, brief not read), ConnectX-7 4x SFP56 cards (25/50G, out of scope).

### 5c. Multi-plane configurations

A plane is an independent fabric: the NIC bandwidth is split into P links, each wired to its own set of switches (ADR-0029). Rows without a source stay out.

| NIC | Tech | Planes | Links × speed per plane | ✔ | Source |
|---|---|---|---|---|---|
| ConnectX-8 C8180 | Ethernet (Spectrum-X) | 1 (`none`), 2 or 4 (`swplb` / `hwplb`) | 1×800G port as 1 plane, 2 planes × 400G, 4 planes × 200G | ✅ | [NVIDIA Network Operator, Spectrum-X NIC configuration](https://docs.nvidia.com/networking/display/kubernetes2671/spectrum-x/spectrum-x-configuration.html), [Spectrum-X page](https://docs.nvidia.com/networking/display/kubernetes2670/spectrum-x/spectrum-x.html) |
| ConnectX-8 C8180 | Ethernet, dual plane | 2 | 2 × 400G (one 800G interface broken into 2×400G, one per plane) | ✅ | [NVIDIA HGX AI Factory, physical topologies](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/networking-physical-topologies.html), [NVL72 AI Factory](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/networking-physical-topologies.html) |
| ConnectX-8 C8180 | Ethernet, quad plane | 4 | 4 × 200G from one 800G NIC (Blackwell Ultra cluster) | ⚠️ | [arXiv 2605.21187 (Spectrum-X multiplane)](https://arxiv.org/html/2605.21187v2), a paper, not a vendor manual |
| ConnectX-9 | Ethernet (Spectrum-X) | 1, 2 or 4 (`hwplb` requires CX-8 or CX-9; `swplb` 2 or 4) | per-plane speed not stated | ⚠️ | [Spectrum-X NIC configuration](https://docs.nvidia.com/networking/display/kubernetes2671/spectrum-x/spectrum-x-configuration.html) |
| ConnectX-8 / ConnectX-9 | InfiniBand | not published | no vendor document describes planes on InfiniBand | ❌ | Quantum-X800 guidance searched, none found |
| BlueField-3 | Ethernet | 1 only | single-plane deployments (HGX H100/H200/B200) | ✅ | [Spectrum-X page](https://docs.nvidia.com/networking/display/kubernetes2670/spectrum-x/spectrum-x.html) |
| Broadcom Thor 2 / Thor Ultra | Ethernet | not published | no Broadcom document describes planes | ❌ | none |
| any | any | 8 | no vendor document | ❌ | none |

Notes:
- Spectrum-X RA 2.3 recommends `hwplb`; `swplb` is for software multiplane deployments. B300/GB300 use two planes.
- The ConnectX-8 modes already in the catalog (800G or 2×400G on InfiniBand; 2×400G, 4×200G and 8×100G on Ethernet) cover every sourced row, so no NIC mode was added.
- Plane counts of 1, 2, 4 and 8 are a sizing assumption (ADR-0029), not a vendor-published set. Only 1, 2 and 4 are sourced.

### 6. Sources

- [NVIDIA QM97xx user manual – introduction](https://docs.nvidia.com/networking/display/qm97x0um/introduction)
- [NVIDIA QM97X0 specifications](https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications)
- [Dell – QM9700 datasheet](https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/nvidia-quantum-2-qm9700-series-datasheet.pdf)
- [NVIDIA XDR switches HW specifications](https://networking-docs.nvidia.com/xdrswitcheshw/1.6/specifications)
- [NVIDIA Q32xx/Q34xx user manual (PDF)](https://docs.nvidia.com/networking/display/nvidia-q32xx-and-q34xx-xdr-800gb-s-infiniband-switch-systems-user-manual.pdf)
- [HPE QuickSpecs – Quantum-X800](https://www.hpe.com/us/en/collaterals/collateral.a50009227enw.html)
- [NVIDIA SN5000 specifications](https://docs.nvidia.com/networking/display/sn5000/specifications)
- [NVIDIA SN5000 2U HW user manual](https://docs.nvidia.com/networking/display/nvidia-spectrum-4-sn5000-2u-switch-systems-hardware-user-manual.pdf)
- [Dell – SN5600 datasheet](https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/nvidia-spectrum-sn5600-datasheet.pdf)
- [Lenovo Press – Spectrum switches](https://lenovopress.lenovo.com/lp2451-nvidia-spectrum-ethernet-switches)
- [VAST KB – SN5610](https://kb.vastdata.com/docs/ethernet-64p-800g-fabric-switch-nvidia-sn5610)
- [NVIDIA blog – co-packaged optics](https://developer.nvidia.com/blog/scaling-ai-factories-with-co-packaged-optics-for-better-power-efficiency/)
- [TechPowerUp – NVIDIA silicon photonics switches](https://www.techpowerup.com/334337/nvidia-commercializes-silicon-photonics-with-infiniband-and-ethernet-switches)
- [Dell – Z9864F-ON spec sheet](https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/dell-powerswitch-z9864f-on-spec-sheet.pdf)
- [Dell – Z9864F-ON spec sheet (DE)](https://www.delltechnologies.com/assetlink/doc/de-de/dell-powerswitch-z9864f-on-spec-sheet-de-dl1lvqi-original.pdf)
- [Tolly – Z9864F-ON performance report](https://www.delltechnologies.com/asset/en-us/products/networking/industry-market/tolly-performance-report-dell-powerswitch-z9864f-on.pdf)
- [Dell Enterprise SONiC matrix 4.4.0](https://www.delltechnologies.com/assetlink/doc/en-us/enterprise-sonic-features-and-supported-platforms-matrix-en-dl1lmfv-original.pdf)
- [Dell blog – PowerSwitch Z9964](https://www.dell.com/en-us/blog/power-your-ai-future-how-dell-powerswitch-unlocks-next-generation-ai-network-performance-and-scale/)
- [Dell press release Nov 2025](https://investors.delltechnologies.com/news-releases/news-release-details/dell-technologies-accelerates-enterprise-ai-powerful-automated)
- [NVIDIA ConnectX-8 SuperNIC user manual](https://docs.nvidia.com/networking/display/nvidia-connectx-8-supernic-user-manual.pdf)
- [ConnectX-8 datasheet (FS mirror)](https://resource.fs.com/mall/resource/connectx-8-supernic-datasheet.pdf)
- [NVIDIA ConnectX-7 supported interfaces](https://docs.nvidia.com/networking/display/connectx7vpi/Supported+Interfaces)
- [NVIDIA ConnectX-7 firmware compatible products](https://docs.nvidia.com/networking/display/connectx7firmwarev28451020/Firmware+Compatible+Products)
- [NVIDIA HGX AI Factory – components](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/components.html)
- [NVIDIA NVL72 AI Factory – components](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html)
- [NVIDIA ConnectX-9 SuperNIC datasheet](https://resources.nvidia.com/en-us-accelerated-networking-resource-library/connectx-9-supernic-datasheet) (also [PNY copy](https://www.pny.com/en-eu/File%20Library/Professional/DATASHEET/MELLANOX/PNY-connectx-datasheet-connectx-9.pdf))
- [NVIDIA ConnectX-9 hardware docs](https://networking-docs.nvidia.com/connectx9hw) and [port configurations](https://networking-docs.nvidia.com/connectx9hw/Port+Configurations)
- [NVIDIA ConnectX-7 introduction](https://networking-docs.nvidia.com/connectx7hw/Introduction), [ConnectX-6 introduction](https://networking-docs.nvidia.com/connectx6vpihw/introduction)
- [NVIDIA BlueField-3 specifications](https://networking-docs.nvidia.com/bf3dpu/specifications)
- [NVIDIA SN6000 introduction](https://networking-docs.nvidia.com/sn6000hw/introduction) and [specifications](https://networking-docs.nvidia.com/sn6000hw/specifications)
- [NVIDIA SN5000](https://networking-docs.nvidia.com/sn5000hw/specifications), [SN4000](https://networking-docs.nvidia.com/sn4000hw/specifications), [SN3000](https://networking-docs.nvidia.com/sn3000hw/specifications), [SN2000](https://networking-docs.nvidia.com/sn2000hw/latest/specifications)
- [NVIDIA SB7800 product brief](https://network.nvidia.com/files/doc-2020/pb-sb7800.pdf), [QM8700 product page](https://www.nvidia.com/en-au/networking/infiniband/qm8700/), [QM87xx manual](https://docs.nvidia.com/networking/display/qm87xx-1u-hdr-200gb-s-infiniband-switch-systems-user-manual.pdf)
- [Dell Networking Quick Reference Guide, June 2026 v2.1 (CDW mirror)](https://webobjects2.cdw.com/is/content/CDW/cdw/on-domain-ca/brand/dell-technologies/july-2026/aug-2026-dell-networking-spec-sheet.pdf)
- [Dell Z9264F-ON spec sheet (mirror)](https://andovercg.com/datasheets/dell-emc-networking-z9264-on-spec-sheet.pdf)
- [Dell Z9332F-ON installation guide](https://dl.dell.com/content/manual52104333-dell-emc-powerswitch-z9332f-on-installation-guide-march-2022.pdf), [spec sheet (mirror)](https://isp-tech.ru/data/dell/dell-z9332f-ON_datasheet.pdf)
- [Broadcom PCIe NIC product brief (Thor, Thor2)](https://docs.broadcom.com/doc/NetXtreme-E-PCIENIC-SG), [BCM57608 brief](https://docs.broadcom.com/doc/BCM57608-PB), [BCM57708 brief](https://docs.broadcom.com/doc/57708-PB), [N1800GO page](https://www.broadcom.com/products/ethernet-connectivity/network-adapters/n1800go)
- [NVIDIA Spectrum-X NIC configuration (Network Operator)](https://docs.nvidia.com/networking/display/kubernetes2671/spectrum-x/spectrum-x-configuration.html), [Spectrum-X page](https://docs.nvidia.com/networking/display/kubernetes2670/spectrum-x/spectrum-x.html)
- [NVIDIA HGX AI Factory topologies](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/networking-physical-topologies.html), [NVL72 AI Factory topologies](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/networking-physical-topologies.html)
- [arXiv 2605.21187, Spectrum-X hardware-accelerated multiplane networking](https://arxiv.org/html/2605.21187v2)

---

> Source: `docs/reference/connectors-optics-cables.md`

## Reference — Connectors, Optics and Cables (100G / 200G / 400G / 800G / 1.6T)

**Purpose:** help choose the cage, optic, cable and fiber connector for a link, and know its capacity. Presales reference first; the app's catalog uses the same figures.
**Updated:** 2026-11-29
**Verification:**
- ✅ means the figure comes from an official vendor document.
- ⚠️ means it comes from an OEM or reseller page, or vendors disagree.
- *(std)* means it is standard industry knowledge, not re-sourced here.

Switches and NICs are covered in the companion reference: `hpc-ai-hardware-catalog.md`.

---

### 1. Capacity rule

**Capacity of a cage = number of electrical lanes × speed per lane.**

| Lane speed (SerDes) | Modulation | Generation |
|---|---|---|
| 25G | NRZ | 100G (QSFP28) |
| 50G | PAM4 | HDR / 200–400G |
| 100G | PAM4 | NDR / 400–800G |
| 200G | PAM4 | XDR / 800G–1.6T |

### 2. Cage / form factors

| Form factor | Lanes × speed | Capacity | Typical use | ✔ |
|---|---|---|---|---|
| SFP28 | 1×25G | 25G | Server frontend (existing NetStack) | *(std)* |
| QSFP28 | 4×25G NRZ | 100G | EDR/100GbE: SB7800, SN2700, SN4600C, S5232F-ON, Z9264F-ON | ✅ (NVIDIA parts list) |
| QSFP56 | 4×50G PAM4 | 200G | HDR/200GbE: QM8700, SN3700, ConnectX-6 | ✅ (NVIDIA parts list) |
| QSFP-DD | 8×50G | 400G | Z9332F/Z9432F | *(std)* |
| QSFP112 | 4×100G | 400G | ConnectX-7/8 dual-port cards; fits a QSFP-DD cage in 4-lane mode | ⚠️ |
| QSFP-DD800 | 8×100G | 800G | | ⚠️ |
| OSFP (NDR) | 8×100G | 800G = **twin-port 2×400G** on switches; single-port 400G (4 lanes) on ConnectX-7 | QM9700, SN5600 | ✅ / ⚠️ lane count |
| OSFP112 | 8×100G | 800G | Dell term for Z9864F-ON ports | ✅ |
| OSFP224 | 8×200G | 1.6T cage capacity = **twin-port 2×800G** on XDR switches; single-port 800G on ConnectX-8/9 | Q3400-RA, Z9964F-ON, SN6600 (64 OSFP224/OSFP cages) | ✅ |

Key points:
- **Cage ≠ port.** A twin-port OSFP cage on a switch is 2 logical ports, so 32 cages give 64 ports (QM9700). Always count logical ports for sizing and cages for optics.
- **1.6T is cage capacity, not a link speed in NetStack.** No NIC runs a 1.6T link (ConnectX-9: 800G per port). Z9964F-ON and SN6600 are sized at 800G and below.
- **"1.6T" on InfiniBand** usually means a twin-port XDR cage (2×800G), not a 1.6T link.
- **Heat sinks.** Switch-side optics are often finned-top (IHS). NIC-side optics are often flat-top (RHS). They are different SKUs for the same speed.

### 2b. Reach by lane speed (NVIDIA LinkX parts list, all ✅ unless noted)

Source: [NVIDIA 400G/200G/100G cables and transceivers parts list](https://docs.nvidia.com/400g-and-200g-50g-pam4-and-100g-25g-nrz-cables-and-transceivers-parts-list.pdf).

| Lane | Cage | Passive DAC (max listed) | AOC (max listed) | Multimode optic | Single-mode optics |
|---|---|---|---|---|---|
| 25G NRZ | QSFP28 (100G) | 5 m (26 AWG; 3 m on 30 AWG Ethernet CA-L; IB EDR 5 m) | 100 m | SR4 100 m (OM4) | DR1 500 m, CWDM4 2 km, LR4 10 km, ER 40 km (IB) |
| 50G PAM4 | QSFP56 (200G) | IB HDR 2 m, Ethernet 2.5 m (0.5 m on 30 AWG) | 150 m (HDR) | SR4 100 m | FR4 2 km |
| 50G PAM4 | QSFP-DD (400G) | 2.5 m | 50 m (Ethernet) | SR8 100 m | DR4 500 m, FR4 2 km, LR4 10 km |
| 100G PAM4 | OSFP / QSFP112 | ≤3 m (800G passive ≤2 m, see section 4) | 30 m | SR8 50 m, see section 3 | DR8 500 m, 2×FR4 2 km |
| 200G PAM4 | OSFP224 | < 0.7 m passive; active copper 2.5–3 m | ⚠️ not found | — | 1.6T 2×DR4: 500 m ✅ ([NVIDIA MMS4A00 datasheet](https://docs.nvidia.com/networking/display/nvidia-mms4a00-1600gbps-2xdr4-twin-port-osfp-2xmpo-1310nm-single-mode-transceiver-up-to-500m.pdf)); 2×FR4 2 km ⚠️ |

- **1.6T copper:** no passive or active 1.6T Ethernet copper cable for Z9964F-ON/SN6600 was found in vendor documents (❌ unpublished). XDR active copper to 2×800G is the only ✅ data point.
- **Reach rule for the app:** keyed by the switch's native lane speed. A breakout (for example 100G from a 200G-lane OSFP224 cage) keeps the native lane row, which is conservative.
- 100G lane breakouts of 200G-lane cages would allow longer copper in practice. Not sourced, so not used.

### 3. Optic types (pluggable transceivers)

| Type | Fiber | Connector | Reach | Speeds | ✔ |
|---|---|---|---|---|---|
| SR4 / 2×SR4 (= SR8) | MMF (OM4) | MPO-12 (8 fibers used) / MPO-16 | 50 m (NVIDIA) – 100 m (others) | 400G / 800G NDR | ✅ 50 m NVIDIA |
| DR4 / 2×DR4 (= DR8) | SMF | MPO-12/APC (2× for twin-port) | 500 m (some 100 m SKUs) | 400G / 800G | ✅ / ⚠️ |
| FR4 / 2×FR4 | SMF | Duplex LC (2× for twin-port) | 2 km | 800G (no standalone 400G FR4 at NVIDIA) | ✅ |
| 1.6T DR8 / 2×DR4 (OSFP224) | SMF | 1× MPO-16 (point-to-point) **or** 2× MPO-12/APC (breakout 2×800G DR4) | 500 m (2 km variants exist) | 1.6T / XDR | ⚠️ |
| 1.6T 2×FR4 (OSFP224) | SMF | 2× duplex LC (800G each) | 2 km | 1.6T | ⚠️ |
| XDR MMS4A00-XM (twin) | SMF | 2× MPO-12/APC | ~500 m | 2×800G XDR | ⚠️ (Lenovo table: 980-9IAH1-00XM00) |

Rules:
- The "2×" prefix means a twin-port module: one 800G link, or 2×400G (or 2×800G for 1.6T).
- **XDR fiber** is the same MPO-12/APC single-mode crossover as NDR. NVIDIA sells straight and 1:2 splitter MPO-12/APC cables from 3 to 150 m ✅.
- **MMF on XDR** is unconfirmed. Assume SMF for XDR.
- Fiber count per link: 400G SR4/DR4 = 8 fibers; 800G SR8/DR8 = 16 fibers ⚠️.

### 4. Copper and active cables

| Type | What it is | 400G / NDR | 800G | XDR (200G lanes) | ✔ |
|---|---|---|---|---|---|
| Passive DAC | Bare copper | ~3 m | **≤2 m** (3 m fails) | **< 0.7 m usable** per NVIDIA; one reseller sells 0.9 m | ⚠️ / ✅ XDR |
| ACC / LACC | Copper + equalizer IC (1.5 W per end) | — | ≤5 m (MCA4J80, twin-port to 2×400G) | **2.5–3 m** (all NVIDIA XDR copper is active) | ✅ |
| AEC | Copper + retimer | — | — | ≤3 m (1.6T to 2×800G) | ⚠️ |
| AOC | Fiber with optics built in | ≤30 m | ≤30 m | *(verify)* | ✅ NDR |

Rules:
- **No transceiver line** for DAC, ACC, AEC or AOC. The cable is the BOM line.
- **Splitter cables** (1 twin-port cage to 2 single-port NIC cages) halve the cable count on the switch side.
- Active cables raise switch power a lot (Q3400: 2.9 kW passive vs 7 kW with active cables).

### 5. Choosing a link, step by step

1. **Speed.** The NIC speed (400G / 800G) and the switch logical port speed must match. Otherwise plan split or downshift: NDR ports can run at 200G for HDR cards.
2. **Distance** (cable route, not straight line; see v6.0 cable-length engine):

   | Distance | 400G / 800G | XDR / 1.6T |
   |---|---|---|
   | ≤ 2 m (same rack) | Passive DAC | ACC / AEC (passive < 0.7 m only) |
   | ≤ 5 m (adjacent rack) | ACC | AEC ≤ 3 m, beyond: optics |
   | ≤ 30 m (same row) | AOC or SR (MMF) ≤ 50 m | DR (SMF) |
   | ≤ 500 m (same hall) | DR4 / 2×DR4 (SMF) | DR8 / 2×DR4 |
   | ≤ 2 km | FR4 / 2×FR4 | 2×FR4 |

3. **Ends.** Switch side: twin-port optic (finned top). NIC side: single-port optic (flat top). They are two different SKUs per link.
4. **Fiber.** MPO-12/APC trunk for DR, duplex LC for FR, MPO for SR. Structured cabling (patch panels) adds MPO cassettes and trunks: a separate BOM line.
5. **Power and cooling.** Active copper and optics count in the switch power.

### 6. Sources

- [NVIDIA cabling guide (DU-10438-001)](https://docs.nvidia.com/cabling-data-centers.pdf)
- [NVIDIA structured cabling for NDR/XDR and 400/800G Ethernet](https://docs.nvidia.com/networking/display/nvidia-interconnect-structured-cabling-requirements-for-infiniband-ndr-xdr-and-400-800g-eth-solutions.pdf)
- [NVIDIA MCA4J80 ACC spec](https://docs.nvidia.com/mca4j80-nxxx-800gb-s-twin-port-osfp-to-2x400gb-s-osfp-infiniband-acc-product-specifications.pdf)
- [NVIDIA transceivers & fiber details (100G-PAM4)](https://docs.nvidia.com/networking/display/400g100gpam4ovdev/transceivers-and-fiber-details-100g-pam4)
- [NVIDIA LinkX interconnect](https://www.nvidia.com/en-us/networking/interconnect/)
- [LinkX configuration maps](https://content.mellanox.com/LinkX/LinkX_Configuration_Maps.pdf)
- [Lenovo Press – Quantum InfiniBand switches (XDR optics part numbers)](https://lenovopress.lenovo.com/lp2452-nvidia-quantum-infiniband-switches)
- [Vitextech – 800G transceiver compatibility for NVIDIA](https://www.vitextech.com/blogs/blog/800g-transceiver-compatibility-for-nvidia-platforms-spectrum-4-quantum-x800-connectx-8-and-bluefield-3)
- [Vitextech – 800G interconnect selection guide](https://www.vitextech.com/blogs/blog/800g-data-center-interconnect-selection-guide)
- [server-parts.eu – NVIDIA GPU cluster cables](https://www.server-parts.eu/post/nvidia-gpu-cluster-cables)
- [NADDOD – 1.6T OSFP224 XDR DAC](https://www.naddod.com/products/102717.html)
- [NADDOD – 1.6T OSFP224 DR8 XDR](https://www.naddod.com/products/102514.html)
- [NADDOD – 1.6T OSFP transceivers](https://www.naddod.com/collections/1600g-osfp-transceivers)
- [Lightwave – Eoptolink 1.6T DR8/DR8-2](https://www.lightwaveonline.com/home/article/55270142/eoptolink-16t-dr8-dr8-2-osfp-optical-transceivers-45)
- [HPCwire – ENET 1.6T OSFP224](https://www.hpcwire.com/off-the-wire/enet-releases-osfp224-optical-transceiver-for-next-gen-data-centers-and-ai-applications/)
- [ConnectX-8 connectivity solution](https://andy663853.substack.com/p/connectx-8-connectivity-solution)
- [Tarluz – 400G/800G cables and transceivers](https://www.tarluz.com/400g-network/400g-800g-ai-data-center-oriented-cables-and-transceivers/)
- [Tarluz – 800G SR8 / 2xDR4 / 2xFR4](https://www.tarluz.com/800g/800g-sr8-2xdr4-2xfr4-and-2xlr4-choosing-by-reach-and-fiber/)
- [Dysfiber – 400G/800G fiber counts](https://www.dysfiber.com/blog/data-center/400g-and-800g-data-center-cabling)
- [AscentOptics – 400G OSFP transceiver types](https://ascentoptics.com/blog/400g-osfp-transceiver-types/)
- [FS – QSFP-DD vs QSFP family](https://www.fs.com/blog/differences-between-qsfpdd-and-qsfp-qsfp28-qsfp56-osfp-cfp8-cobo-1213.html)
- [Fibermall – QSFP-DD vs OSFP vs QSFP112](https://www.fibermall.com/blog/400g-qsfp-dd-vs-osfp-vs-qsfp56.htm)
- [NVIDIA 400G/200G/100G cables and transceivers parts list](https://docs.nvidia.com/400g-and-200g-50g-pam4-and-100g-25g-nrz-cables-and-transceivers-parts-list.pdf)
- [NVIDIA MMS4A00 1.6T 2xDR4 OSFP datasheet](https://docs.nvidia.com/networking/display/nvidia-mms4a00-1600gbps-2xdr4-twin-port-osfp-2xmpo-1310nm-single-mode-transceiver-up-to-500m.pdf)

---

> Source: `docs/research-v7.0-hpc-ai-domain.md`

## Research — HPC & AI Cluster Networking (Dell + NVIDIA)

**Project:** NetStack v7.0 candidate — HPC (InfiniBand + Ethernet) then AI cluster sizing
**Purpose:** Presales quoting — "how many switches, optics and cables to order" for HPC/AI clusters
**Vendor scope:** Dell (PowerSwitch, Enterprise SONiC) + NVIDIA (Quantum InfiniBand, Spectrum-X Ethernet, LinkX, ConnectX)
**Researched:** 2026-11-28
**Confidence:** MEDIUM — many figures come from OEM/reseller pages; items marked *(verify)* must be checked against the vendor datasheet before they enter the catalog.

---

### 1. Why this is a different world from the current NetStack

| Aspect | Current NetStack (Ethernet / FC) | HPC / AI fabric |
|---|---|---|
| Sizing driver | Servers × ports per server | Nodes × **NICs per node** (AI: 8 per GPU node, 1:1 GPU:NIC) |
| Target ratio | Oversubscription accepted (3:1 typical) | **Non-blocking 1:1** fat tree is the default |
| Topology | Leaf-spine per rack (ToR pair) | Fat tree (2 or 3 levels), **rail-optimized** for GPU, multi-plane |
| Leaf placement | ToR / MoR / BoR per rack | Leafs grouped per **Scalable Unit (SU)**, often in network racks |
| Port model | 1 cage = 1 port (+ breakout) | **Twin-port OSFP**: 1 cage = 2 logical ports; splitting changes radix |
| Optics | Secondary line item | Dominant cost; switch side twin-port, NIC side single-port |
| Networks | Data + OOB (+ FC) | **4 separate networks**: compute/backend, storage, frontend/in-band, OOB |
| Extras | — | Subnet manager / UFM appliance (IB), liquid-cooling variants |

### 2. Speed generations

| Generation | InfiniBand | Ethernet | Lane SerDes | Cage |
|---|---|---|---|---|
| HDR | 200G | 200GbE | 50G PAM4 | QSFP56 |
| NDR | 400G | 400GbE | 100G PAM4 | OSFP (twin-port 2×400G on switch) |
| XDR | 800G | 800GbE | 200G PAM4 | OSFP224 (twin-port 2×800G = "1.6T" cage) |
| — | (none public at 1.6T per port) | **1.6TbE** (IEEE 802.3dj, 2026) | 200G | OSFP224 / CPO |

- 1.6T Ethernet silicon exists: Broadcom **Tomahawk 6** and NVIDIA **Spectrum-6**, both 102.4 Tb/s (64×1.6T or 128×800G). Whether a box exposes native 1.6T front-panel ports depends on the OEM.
- On InfiniBand, "1.6T" in marketing usually means a **twin-port XDR cage** (2×800G), not a 1.6T port.

### 3. Hardware catalog candidates

#### 3.1 NVIDIA InfiniBand switches (Dell resells: Dell hosts the QM9700 datasheet)

| Model | Gen | Logical ports | Cages | U | Throughput | Power | Notes |
|---|---|---|---|---|---|---|---|
| QM9700 | NDR | 64×400G (or 128×200G split) | 32 OSFP | 1U | 51.2 Tb/s | 720 W typ (passive), 1660 W max (active) | Internal subnet manager |
| QM9790 | NDR | 64×400G | 32 OSFP | 1U | 51.2 Tb/s | same | Externally managed (UFM) |
| Q3200-RA | XDR | 72×800G (2 independent switches × 36) | 36 OSFP224 | 2U | — | *(verify)* | |
| Q3400-RA | XDR | 144×800G | 72 OSFP224 | 4U | 115.2 Tb/s | *(verify)* | Radix 144: 2-level fat tree > 10k endpoints |

#### 3.2 NVIDIA Spectrum-X Ethernet switches

| Model | ASIC | Ports | U | Throughput | Notes |
|---|---|---|---|---|---|
| SN5600 / SN5610 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 160 MB buffer; power/airflow conflict across sources *(verify)* |
| SN6800-LD | Spectrum-6 ×4 | 512 ports, co-packaged optics | 5U | 409.6 Tb/s | Few public specs *(verify)* |

#### 3.3 Dell PowerSwitch (Enterprise SONiC)

| Model | ASIC | Ports | U | Status | Notes |
|---|---|---|---|---|---|
| Z9432F-ON | — | 32×400G | 1U | In catalog today | Small HPC/RoCE fabrics |
| Z9864F-ON | Tomahawk 5, 51.2 Tb/s | 64×800G (OSFP112 vs QSFP112-DD — Dell docs disagree) | 2U | Shipping | Breakout 100/200/400G; <700 ns; adaptive routing; Dell claims 8K GPUs in a 2-tier 400G fabric |
| Z9964F-ON / Z9964FL-ON | Tomahawk 6, 102.4 Tb/s | *(verify — not published)* | *(verify)* | Announced SC25, GA 2H26 | FL = direct liquid cooling |

#### 3.4 NICs (drive the leaf port count)

| NIC | Speed | Mode notes | Typical use |
|---|---|---|---|
| ConnectX-7 | 400G (NDR / 400GbE) | | HGX H100/H200/B200 backend *(B200 count verify)* |
| ConnectX-8 SuperNIC | 800G | 1×800G IB (XDR) **or** 2×400GbE Ethernet; also 4×200G | HGX B300: 8 per node, 1:1 GPU; GB300 NVL72: 4 per tray |
| BlueField-3 | up to 400G | DPU | Frontend / north-south, 1–2 per node |

An HGX B300 node carries about 6.4 Tb/s of scale-out bandwidth (8×800G).

### 4. Topologies and sizing formulas

#### 4.1 Fat tree (Clos) — HPC default

With switch radix **k** (logical ports), non-blocking:

- **2 levels:** max endpoints = **k²/2**. Leafs: k/2 down, k/2 up. Spines = k/2 at full scale.
  - QM9700 (k=64) → 2,048 endpoints
  - Q3400 (k=144) → 10,368 endpoints (matches the vendor's ">10,000")
  - Z9864F / SN5600 at 800G (k=64) → 2,048; at 400G split (k=128) → 8,192 (matches Dell's "8K GPUs")
- **3 levels:** max endpoints = **k³/4** *(standard construction; derived, not sourced)*.
- Practical rule from literature: 2 tiers up to ~5–8k hosts, 3 tiers beyond.
- **Blocking / tapered:** fewer up-links per leaf (e.g. 2:1) cuts spines and optics; common for CPU-only HPC, rare for AI training backends.

Partial build-out formulas (what a quote needs):
```
leafs   = ceil(endpoints / (k/2))            # non-blocking
uplinks = leafs × (k/2)                      # = endpoints
spines  = ceil(uplinks / k)                  # 2-level, until spines > k/2 → go 3-level
```

#### 4.2 Rail-optimized (AI backend)

- NIC *n* of every node in an SU lands on leaf *n* (rail *n*). Leafs per SU = NICs per node × (leafs per rail).
- DGX H100 SuperPOD: SU = 32 nodes (256 GPUs), 8 leafs per SU (one per rail), 4 spines per SU in a 256-GPU case study *(vendor blog)*.
- DGX A100 SuperPOD: SU = 20 nodes over 6 racks, 8 leafs per SU.
- GB200 SuperPOD: spine-leaf groups (SLG), up to 16 SUs, 8 leafs + 6 spines per SLG.
- GB300 NVL72 (Spectrum-X): rail-optimized, non-blocking, **dual plane**; SU = 18 trays (72 GPUs); examples at 4 SU (288 GPUs) and 8 SU (576 GPUs).

#### 4.3 Other topologies (probably out of scope)

- **Dragonfly / Dragonfly+**: large HPC (TOP500 class); mostly HPE Slingshot, outside Dell+NVIDIA scope.
- **NVLink scale-up** (NVL72): 9 NVLink switch trays inside the rack, copper spine — part of the rack SKU, not a NetStack line item.

### 5. The four networks of a cluster

| Network | Purpose | Typical design | Sizing hints found |
|---|---|---|---|
| Compute / backend | GPU-GPU or MPI east-west | IB or Spectrum-X / Z9864F, non-blocking, rail-optimized | 1 port per NIC |
| Storage | Parallel file system / object | Ethernet or IB, often separate fabric | NVL72 ref: 2×SN5600 per rack for CPU+storage, each node 2×400G to 2 switches |
| Frontend / in-band mgmt | User access, scheduler, provisioning | Dell: converged EVPN-VXLAN 25–400GbE | BlueField-3 or 2 ports per node |
| OOB | BMC, switch mgmt | 1G, physically isolated | NVL72 ref: 3×1G per tray (54 per 18-tray rack) |

Existing NetStack Ethernet leaf-spine + OOB engines can very likely size the **frontend** and **OOB** networks as-is. That is reuse, not new work.

### 6. Cabling and optics (largest BOM risk)

| Medium | NDR / 400–800G | XDR / 1.6T cage |
|---|---|---|
| Passive DAC | ≤2 m at 800G (3 m fails — disputed) | ≤1 m (1.6T OSFP to 2×OSFP) |
| ACC (active copper) | ≤5 m (MCA4J80, 1.5 W per end) | AEC ≤3 m |
| AOC | ≤30 m | *(verify)* |
| MMF SR4 (MPO) | ≤50 m | possibly not supported *(verify)* |
| SMF DR4 | 100 m / 500 m | DR8 twin-port (MMS4A00-XM) |
| SMF FR4 | 2 km | *(verify)* |

BOM accounting rules:
- **Switch side** uses twin-port transceivers: 1 optic serves 2 links. **NIC side** uses single-port optics (ConnectX-8 does not take a twin-port DR8).
- Splitter cables (1 switch cage to 2 NICs) remove one optic per pair. The quote must state which cabling option it assumes.
- Short reach (DAC/ACC) only works inside a rack or to an adjacent rack. Rail-optimized SUs with leafs in a network rack usually need optics. This ties into the existing v6.0 cable length engine.

### 7. InfiniBand-specific line items

- **Subnet manager:** the internal SM on QM9700 is quoted (reseller) at up to ~2,000 nodes *(verify)*. Beyond that, or for HA, add **UFM** (Enterprise / SDN / Cyber-AI appliances: physical 1U/2U boxes, BOM lines with their own cabling).
- **SHARP** (in-network reduction) is a licence/feature choice, not hardware.
- Managed (QM9700) vs externally managed (QM9790) models: a quote choice tied to UFM.

### 8. Power and cooling

- GB300 NVL72 rack: up to 142 kW (8×33 kW power shelves); ~85% liquid cooled.
- Network switches: QM9700 720 W typ / 1,660 W max with active cables; Z9964FL-ON is a liquid-cooled variant. The existing v6.0 power budget can extend to these, with an air/liquid flag.

### 9. Standards and trends to watch

- **Ultra Ethernet (UEC) 1.0**, June 2025 (1.0.1 since): new transport (UET, ~75% from HPE Slingshot), packet spraying. 800G UEC validation is underway (Broadcom/Keysight, March 2026). Not a BOM change yet.
- **IEEE 802.3dj** (1.6TbE) expected to complete in 2026.
- **Co-packaged optics** (Spectrum-6, Spectrum-X Photonics): removes pluggable optics from the BOM. The catalog model must allow "optics integrated".

### 10. Fit with NetStack (input for the design)

Reusable:
- Rack config, OOB engine, frontend leaf-spine engine, cable-length engine (v6.0), power budget, export pipeline, JSON catalog override (ADR-0012), mode/store pattern.

New:
- **Radix-driven fat-tree engine** (2/3 levels, blocking factor, partial build-out) instead of the rack-pair leaf formula.
- **Node profile** input: NICs per node, NIC speed, port mode (1×800 / 2×400), GPU count.
- **Rail / SU grouping** and **planes** (single/dual).
- **Twin-port cage model** and splitting in the catalog (logical ports ≠ cages).
- **Optics-per-link accounting** with switch-side and NIC-side SKUs.
- InfiniBand as a **third parallel domain** (ADR-0009), Spectrum-X/Dell 800G as an extension of the Ethernet catalog *or* a new domain. This is a design decision.
- Possibly a "cluster" mode composing backend + storage + frontend + OOB, mirroring Converged mode.

### 11. Presales pitfalls

1. Counting cages instead of logical ports, or the reverse. Twin-port doubles or halves the switch count.
2. Forgetting that ConnectX-8 in Ethernet mode is **2×400G**: the leaf port count doubles versus IB XDR 1×800G.
3. Quoting passive DAC at 800G beyond 2 m (link failures) or MMF on XDR.
4. Applying the 3:1 Ethernet oversubscription habit to an AI backend. Default must be 1:1.
5. Omitting storage / frontend / OOB networks. The backend fabric is only part of the quote.
6. Omitting UFM / subnet manager on large IB fabrics.
7. Quoting a switch not yet GA (Z9964F-ON: 2H26).
8. Catalog rot: generations change every ~18 months, so keep specs in JSON override, not code only.

### 12. Open gaps (to close before catalog / engine work)

> Datasheet pass done 2026-11-28: see `docs/reference/hpc-ai-hardware-catalog.md` and `docs/reference/connectors-optics-cables.md`. Closed: Q3200/Q3400 power, SN5600/SN5610 power, Z9864F-ON cage (OSFP112) and power, QM97xx internal SM 2,000 nodes, XDR copper (active only, 2.5–3 m). Still open: items below marked in the reference docs with ⚠️/❌.

- Z9964F-ON port configuration, power, and SONiC feature set.
- Q3200/Q3400 power; SN5600 power/airflow (sources conflict).
- Official XDR DAC/ACC/AOC reach and MMF support (NVIDIA LinkX datasheets).
- Internal SM node limit; UFM sizing rule.
- HGX B200 backend NIC count; GB300 NVL72 ports per ConnectX-8 (single vs dual-port reading gives 72 vs 144 ports/rack).
- ~~Typical HPC CPU-node HCA count~~ — confirmed by user 2026-11-28: HPC CPU node = 1 HCA; AI GPU node = 8 backend NICs + separate frontend NICs.
- Dell order codes for resold NVIDIA switches and LinkX parts.

### Sources

- [Broadcom BCM78910 (Tomahawk 6)](https://www.broadcom.com/products/ethernet-connectivity/switching/strataxgs/bcm78910-series)
- [NADDOD – Spectrum-6 vs Tomahawk 6](https://www.naddod.com/ai-insights/spectrum-6-vs-tomahawk-6-102-4t-ai-ethernet-asic-comparison)
- [Gainam – AI DC networking, road to 1.6T](https://gainam.com/insights/ai-data-center-networking)
- [NVIDIA QM97X0 specifications](https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications)
- [Dell – NVIDIA Quantum-2 QM9700 datasheet](https://www.delltechnologies.com/asset/en-us/products/networking/technical-support/nvidia-quantum-2-qm9700-series-datasheet.pdf)
- [HPE QuickSpecs – Quantum-X800](https://www.hpe.com/us/en/collaterals/collateral.a50009227enw.html)
- [NADDOD – Q3400-RA](https://www.naddod.com/products/nvidia-networking/102612)
- [Lenovo Press – NVIDIA Quantum InfiniBand switches](https://lenovopress.lenovo.com/lp2452-nvidia-quantum-infiniband-switches)
- [NVIDIA Ethernet switching](https://www.nvidia.com/en-us/networking/ethernet-switching/)
- [Lenovo Press – NVIDIA Spectrum switches](https://lenovopress.lenovo.com/lp2451-nvidia-spectrum-ethernet-switches)
- [Dell Z-series AI fabric switches](https://www.dell.com/en-us/shop/ipovw/networking-z-series)
- [Dell AI networking switches](https://www.dell.com/en-us/shop/storage-servers-and-networking-for-business/sf/ai-switches)
- [Dell Enterprise SONiC compatibility matrix 4.4.0](https://www.delltechnologies.com/assetlink/doc/en-us/enterprise-sonic-features-and-supported-platforms-matrix-en-dl1lmfv-original.pdf)
- [Dell blog – PowerSwitch next-gen AI (Z9964)](https://www.dell.com/en-us/blog/power-your-ai-future-how-dell-powerswitch-unlocks-next-generation-ai-network-performance-and-scale/)
- [DCD – Dell AI portfolio update](https://www.datacenterdynamics.com/en/news/dell-updates-its-server-storage-and-networking-portfolios-to-support-ai-deployments-at-scale/)
- [Dell press release Nov 2025](https://investors.delltechnologies.com/news-releases/news-release-details/dell-technologies-accelerates-enterprise-ai-powerful-automated)
- [NVIDIA DGX SuperPOD H100 RA](https://docs.nvidia.com/https:/docs.nvidia.com/dgx-superpod-reference-architecture-dgx-h100.pdf)
- [NVIDIA GB200 SuperPOD network fabrics](https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest/network-fabrics.html)
- [Vitextech – H100 SuperPOD 256-GPU case study](https://www.vitextech.com/blogs/case-studies/h100-superpod-optics-a-256-gpu-fabric-case-study)
- [NVIDIA NVL72 AI Factory – network logical architecture](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/network-logical-architecture.html)
- [NVIDIA NVL72 AI Factory – components](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html)
- [NVIDIA HGX AI Factory – components](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/components.html)
- [Dell – NVIDIA Spectrum with Dell SONiC overview](https://www.dell.com/en-us/infohub/articles/dell-technologies-ai-fabrics-overview-nvidia-spectrum-with-dell-sonic)
- [Dell – Palantir-Dell AIOS RA](https://www.dell.com/en-us/infohub/articles/palantir-dell-sovereign-ai-operating-system-reference-architecture)
- [Solnushkin – Automated design of two-layer fat trees](https://arxiv.org/pdf/1301.6179)
- [UMD CMSC714 – fat tree & dragonfly](https://www.cs.umd.edu/class/fall2019/cmsc714/slides/10-cmsc714-fattree-dragonfly.pdf)
- [Al-Fares et al. SIGCOMM'08](https://www.cs.princeton.edu/courses/archive/fall10/cos597B/papers/fattree-sigcomm08.pdf)
- [Glenn Klockwood – fat tree](https://glennklockwood.com/garden/fat-tree)
- [NVIDIA MCA4J80 ACC spec](https://docs.nvidia.com/mca4j80-nxxx-800gb-s-twin-port-osfp-to-2x400gb-s-osfp-infiniband-acc-product-specifications.pdf)
- [NVIDIA structured cabling for NDR/XDR](https://docs.nvidia.com/networking/display/nvidia-interconnect-structured-cabling-requirements-for-infiniband-ndr-xdr-and-400-800g-eth-solutions.pdf)
- [server-parts.eu – NVIDIA GPU cluster cables](https://www.server-parts.eu/post/nvidia-gpu-cluster-cables)
- [NADDOD – 1.6T OSFP224 DR8 XDR](https://www.naddod.com/products/102514.html)
- [Vitextech – 800G transceiver compatibility](https://www.vitextech.com/blogs/blog/800g-transceiver-compatibility-for-nvidia-platforms-spectrum-4-quantum-x800-connectx-8-and-bluefield-3)
- [ConnectX-8 connectivity solution](https://andy663853.substack.com/p/connectx-8-connectivity-solution)
- [NVIDIA UFM-SDN appliance manual](https://docs.nvidia.com/networking/display/ufmapphwum25)
- [Linux Foundation – UEC 1.0](https://www.linuxfoundation.org/press/uec-launches-spec-1.0)
- [Network World – UEC 1.0](https://www.networkworld.com/article/4006285/ultra-ethernet-consortium-publishes-1-0-specification-readies-ethernet-for-hpc-ai.html)
- [Lenovo Press – GB300 NVL72](https://lenovopress.lenovo.com/lp2357)
- [Supermicro GB300 NVL72](https://www.supermicro.com/en/products/system/gpu/48u/srs-gb300-nvl72)

### 13. v7.1 speed range research (2026-11-29)

Method: Perplexity MCP was docs-scoped only (unusable), so research used extended WebSearch, then NVIDIA, Dell and Broadcom documents opened directly. Full tables are in `docs/reference/hpc-ai-hardware-catalog.md` section 5b.

Findings:
- **No NIC runs a 1.6T link.** ConnectX-9 datasheet: 800 Gb/s max per port; "1.6 Tb/s" is per-GPU aggregate. ConnectX-8 C8180 Ethernet tops at 2x400 (no 800GbE mode); ConnectX-9 C9180 adds 1x800GbE. Broadcom Thor Ultra is 1x800.
- **No InfiniBand product has a 1.6T per-port link.** XDR is 800G per port; 1.6T is the twin-port OSFP224 cage.
- **1.6T Ethernet switches (air-cooled):** Dell Z9964F-ON (64 OSFP224, 3U, 4,987 W max) and NVIDIA SN6600 (64 OSFP, 3U, 3.94 kW typ). Per the user's decision they are sized as 800G and below; 1600 is cage capacity only.
- **Excluded:** SN6810-LD, SN6800-LD (co-packaged optics, liquid, 48 VDC busbar; SN6800 is 4 ASICs), SN6600-LD, Z9964FL-ON (liquid), Z9332F-ON 2x200 (Dell publishes no 200G mode), Broadcom P1100G (no document), N1400GD (OCP variant), Q3400-RA 400G split (Dell table misaligned).
- **Z9432F-ON** moves from unverified to verified (Dell quick reference). **S5232F-ON** and **Z9264F-ON** are verified too.
- Z9332F-ON power differs between Dell docs (1,004 W typ / 1,245 W max in the install guide, 900 / 1,500 W in the spec sheet). The existing catalog uses 900/1,500.
- Reach rows for 25G and 50G lanes come from the NVIDIA LinkX parts list. No 1.6T copper is published.

Open questions:
- Mixed-speed uplinks (for example 400G to servers, 800G leaf-spine) are future work; v7.1 keeps one link speed per fabric.
- Native-lane reach is conservative for 100G breakouts of 200G-lane cages.
- Z9964F-ON typical power and a stand-alone spec sheet are unpublished; Dell PDFs return 403 to default scripted fetches (a browser User-Agent works for some); the Dell-hosted quick reference could not be fetched in time, so the CDW mirror is cited.
- ConnectX-9 C9220/C9210 are TBD on NVIDIA's port configurations page; ConnectX-7 per-OPN speeds.
- SN6800 port count: NVIDIA docs say 2048x200G, an NVIDIA blog says 512x800G.
- QM8700/QM8790 EoL status is from a search summary, not read in the manual.


---

> Source: `docs/adr/0023-hpc-ai-scope-dell-nvidia.md`

## ADR-0023: HPC & AI Cluster Sizing Scope — Presales, Dell + NVIDIA

### Status
Accepted

### Date
2026-11-28

### Context
Requests for HPC clusters (InfiniBand and Ethernet) are increasingly frequent, and AI clusters are expected next. NetStack covers Dell leaf-spine / three-tier Ethernet, Brocade FC and the Converged mode, but none of the HPC/AI architectures: non-blocking fat trees, rail-optimized GPU fabrics, twin-port OSFP cages, 400G/800G/1.6T generations, InfiniBand subnet management.

Domain research: `docs/research-v7.0-hpc-ai-domain.md`.

### Decision
- **Purpose:** presales quoting. The output stays a Bill of Materials (switches, optics, cables, appliances) with topology and rack views. Performance tuning and simulation are out of scope.
- **Vendor scope:** Dell (PowerSwitch Z-series under Enterprise SONiC) **and** NVIDIA directly (Quantum InfiniBand, Spectrum-X Ethernet, LinkX optics/cables, ConnectX NICs).
- **Order:** HPC first (InfiniBand + Ethernet), AI second, built on the HPC work.
- Other vendors (HPE Slingshot, Arista, Cisco) and dragonfly topologies are out of scope.

### Consequences
- The hardware catalog grows with NVIDIA switch families and 800G/1.6T Dell models. These generations change every ~18 months, so the JSON catalog override (ADR-0012) becomes the primary maintenance path.
- Catalog entries sourced from resellers stay flagged until checked against the vendor datasheet (see the research doc, §12 "Open gaps").
- Engine, schema and UI decisions (parallel InfiniBand domain, port model, cluster mode) are taken in later ADRs once the design is approved.

---

> Source: `docs/adr/0024-hpc-cluster-composed-mode.md`

## ADR-0024: HPC Cluster as a Composed Mode with One Radix-Driven Fat-Tree Engine

### Status
Accepted

### Date
2026-11-28

### Context
ADR-0023 scopes HPC/AI presales sizing for Dell + NVIDIA. Research (`docs/research-v7.0-hpc-ai-domain.md` §4, §10) shows the fat-tree math is the same for InfiniBand and Ethernet: it depends only on the switch radix, the blocking factor and the endpoint count. The technologies differ in catalog (switches, optics, NICs) and in a few InfiniBand-only items (subnet manager, UFM). A cluster quote also needs storage, frontend and OOB networks. The existing `calculateBOM()` can likely size the frontend and OOB networks.

Three approaches were considered:
1. **Composed "HPC Cluster" mode**: a new domain with one fat-tree engine, InfiniBand or Ethernet chosen by catalog; it reuses `calculateBOM()` for the frontend and OOB, like Converged mode.
2. InfiniBand as a strictly parallel third domain, with Ethernet HPC as an extension of the current Ethernet mode. This duplicates the fat-tree logic, and the per-rack leaf-pair engine fits leaf groups per Scalable Unit poorly.
3. Backend fabric only. This is the fastest to ship but leaves the quote incomplete (pitfall #5 in the research).

### Decision
Approach 1. A new HPC cluster domain (catalog / schemas / engine) holds a single radix-driven fat-tree engine shared by InfiniBand and Ethernet backend fabrics. It composes with the existing Ethernet engine for the frontend and OOB networks. The AI work extends this domain (rail-optimized grouping, GPU node profiles).

ADR-0009 (no shared generics between Ethernet and FC) still applies to Ethernet and FC. Within the HPC domain, InfiniBand and Ethernet share the fat-tree engine on purpose. The existing Ethernet and FC domains are not refactored.

### Consequences
- One engine to test for both fabric technologies; technology-specific items (UFM, subnet manager, optics SKUs) come from the catalog and small per-technology rules.
- A 4th entry in the mode selector, with its own persisted input store and derived result store (same pattern as Converged).
- The detailed design (inputs, storage network handling, growth sizing, UI) is in the design doc under `docs/superpowers/specs/`.

---

> Source: `docs/adr/0025-hpc-phased-growth-sizing.md`

## ADR-0025: HPC Phased Growth — Size for the Target, Quote the Delta

### Status
Accepted

### Date
2026-11-28

### Context
HPC customers often buy a first phase (e.g. 256 nodes) while planning a larger target (e.g. 1,024). In a fat tree, the number of levels (2 vs 3) and the spine layer depend on the **final** endpoint count. Quoting only the requested size can lead to a later 2-to-3-level migration and a full re-cabling. Later phases are added to an already-deployed fabric, which is the brownfield case covered for Ethernet by ADR-0019.

### Decision
The HPC cluster input carries two node counts, plus the brownfield logic from ADR-0019:
- **Target nodes**: drives the fabric design (levels, spine count, leaf groups).
- **Nodes for this quote**: drives what is bought in this phase.
- **Already deployed** (from ADR-0019): the existing part of the fabric is excluded from the BOM purchase quantities, but stays in topology, port and ratio calculations.

The BOM shows the quantities to order for this phase. The topology shows the full target fabric with the existing part and the future part marked as such.

### Consequences
- **Spine purchase policy is a per-quote choice** (decided 2026-11-28):
  - **Day-one spines (default):** all target spines are bought in the first phase. Later phases only add leafs, with no re-cabling.
  - **Pro-rata spines:** only the spines needed for the deployed + quoted nodes are bought. The first quote is lighter, but uplinks must be redistributed (re-cabled) at each phase; the BOM shows an advisory.
- Validation: nodes for this quote + already deployed ≤ target nodes, otherwise a typed constraint violation.
- Same visual convention as the ADR-0019 brownfield toggle.

---

> Source: `docs/adr/0026-hpc-reference-catalogs.md`

## ADR-0026: Two Reference Catalogs as Documents, Source of the App Catalog

### Status
Accepted

### Date
2026-11-28

### Context
HPC/AI hardware is new to the user, and generations change quickly (NDR 400G → XDR 800G → 1.6T within about 3 years). Presales work needs a readable reference on hardware specs and on connector/optic/cable choice, outside the app. The app catalog (`src/domain/catalog/hpc.ts`) needs the same figures. Many public figures come from resellers and disagree with each other.

### Decision
Keep two reference catalogs as Markdown documents in `docs/reference/`:
1. `hpc-ai-hardware-catalog.md`: switches (NVIDIA InfiniBand, Spectrum-X, Dell PowerSwitch), NICs, GPU node platforms.
2. `connectors-optics-cables.md`: cage form factors and capacity (lanes × lane speed), optic types, copper/active cables, reach, and a step-by-step link selection guide.

Every figure carries a verification mark (official ✅ / reseller ⚠️ / unpublished ❌) and a source link. These documents are the source for the app catalog. A catalog entry is `verified: true` only if its reference row is ✅. Connector choice guidance stays a document; it is not an app feature in this milestone.

### Consequences
- One place to update when a new generation ships; the app catalog follows.
- Reviewers can trace every catalog value to a source.
- The documents must be refreshed with each catalog change. A stale reference is a quoting risk.

### Follow-up
JSON overrides for the HPC catalog are not wired: `HPCSwitchModelId` is a closed union, so wiring them needs dynamic model ids first. The unused `mergeHPCSwitchCatalog` was removed.

---

> Source: `docs/adr/0027-hpc-fat-tree-sizing-rules.md`

## ADR-0027: HPC Fat-Tree Sizing Rules

### Status
Accepted

### Date
2026-11-28

### Context
HPC fabrics (InfiniBand or RoCE) are non-blocking fat trees sized from switch radix, not from the leaf-spine formulas of ADR-0011 (fixed 48+4 leaf, spine = ceil(leafs / 32)). ADR-0024 keeps new topologies as separate engines, and ADR-0025 requires the fabric to be designed for the target node count. A fat tree only works when every leaf has the same number of links to every spine, so the spine count cannot be a plain ceiling.

### Decision
Implemented in `src/domain/engine/hpc/fat-tree.ts`.

- **Leaf port split:** `down = floor(k·b / (b+1))`, `up = k − down`, with `k` the leaf radix and `b` the blocking ratio (1 = non-blocking). Example: 64 ports give 32/32 at 1:1 and 42/22 at 2:1.
- **Divisor rounding:** an upper-tier count is the smallest divisor of the uplinks per lower switch that is at least `ceil(lowerCount · uplinks / upperRadix)`. Every lower switch then has equal links to every upper switch. Example: 5 leafs with 32 uplinks need 3 spines, which becomes 4.
- **Minimum 2 spines, applied before rounding:** the floor of 2 (ADR-0011) goes into the minimum passed to the divisor search, never as `max(2, …)` afterwards. Example: Z9432F 400G at 2:1 has `up = 11` (prime), 21 endpoints need 2 spines, and the result is 11. When rounding inflates the count like this, the engine keeps the balanced count and raises an advisory (`spinesBeforeRounding` vs `spines`) instead of silently changing the design.
- **Level choice:** 2 levels when `endpoints ≤ spineRadix · down` (non-blocking: k²/2), otherwise 3 levels up to `spineRadix · floor(spineRadix/2) · down` (k³/4). Above that the design is `null` (capacity violation).
- **3-level planes and pods:** a pod holds `floor(spineRadix/2)` leafs, with `aggUp = spineRadix − leafsPerPod`. `pods = ceil(leafs / leafsPerPod)`, `aggregations = pods · up` (one aggregation switch per pod per plane), and `spines = up · upperTierCount(pods, aggUp, spineRadix)`.
- **Blocking at the leaf tier only:** aggregation and spine tiers are non-blocking.

Worked examples (QM9700, radix 64):
- 1024 nodes: 2 levels, 32 leafs, 16 spines.
- 4096 nodes: 3 levels, 128 leafs, 128 aggregations, 64 spines, 32 leafs per pod.
- 1024 nodes at 2:1: 25 leafs, 11 spines (22 uplinks, divisor of 22 at least 9).
- 2048 nodes stay at 2 levels, 2049 go to 3.

### Amendment: cage-aligned leaf port split

The leaf `down` count is rounded down to a multiple of the leaf's ports-per-cage at the link speed, with `up = radix − down`, so the downlink and uplink tiers never share a twin-port cage. QM9700 at 4:1 gives `down` = 50 and `up` = 14 (25 + 7 cages) instead of 51/13. Ratios 1 and 2 are unchanged on QM9700, SN5600 and Z9432F-ON (single-port cages need no rounding). The spine rounding rules above use the new `up`.

### Consequences
- Spine counts can exceed the plain ceiling when the uplink count has few divisors (prime `up`); the BOM shows an advisory.
- The 3-level construction is an idealised folded Clos; real deployments may differ (rail-optimised, dragonfly), which stays out of scope.
- Pure arithmetic with no catalog dependency, testable in isolation (ADR-0016).

### Amendment: ports-per-cage per side

Switch transceivers are counted per side: each end of a switch tier uses its own model's ports-per-cage (leaf-upper: leaf model below, spine model above; aggregation-spine: spine model on both ends). Copper cables at a switch tier number `min(lowerCages, upperCages)`: a fan-out cable joins one twin cage to two single cages, and twin-to-twin pairs one cable per cage. This assumes links pair up cage to cage; when a leaf-spine pair has a single link, one twin cable cannot land both links on one spine, so the count is a lower bound.

---

> Source: `docs/adr/0028-hpc-speed-range-and-nic-vendors.md`

## ADR-0028: HPC Speed Range and NIC Vendors

### Status
Accepted

### Date
2026-11-29

### Context
v7.0 modelled 400G and 800G links with NVIDIA NICs only (ADR-0023). Presales also needs 100G and 200G fabrics, and 1.6T hardware has appeared (Dell Z9964F-ON, NVIDIA SN6600). Research (research §13) found that no NIC and no InfiniBand port runs a 1.6T link: ConnectX-9 is 800G per port, and 1.6T is cage capacity or per-GPU aggregate. Broadcom Thor NICs are common in Dell Ethernet servers.

### Decision
1. **Speed set.** Link speeds are 100, 200, 400 and 800G, one speed per fabric. 1600 is cage capacity only (twin-port 2x800G or one OSFP224 cage) and never a link speed; Z9964F-ON and SN6600 are sized at 800G and below. Mixed-speed uplinks are future work.
2. **Broadcom NICs (Ethernet only).** This widens ADR-0023 (Dell + NVIDIA scope): Broadcom Thor, Thor2 and Thor Ultra NICs are added with Ethernet modes only. Switches stay Dell + NVIDIA.
3. **Reach rule.** Reach is keyed by the switch's native lane speed (25, 50, 100, 200G). A breakout keeps the native lane row, which is conservative where a slower breakout would allow longer copper.
4. **Verification policy (extends ADR-0026).** A model is `verified: true` only if an official vendor document gives its figures. A vendor-authored document retrieved from a mirror (CDW, reseller hosting) counts as official; cite the vendor URL and the mirror. Anything without such a document is `verified: false` and raises `HPC_UNVERIFIED_CATALOG`. Liquid-cooled, co-packaged-optics and busbar models stay documented in the reference but out of the catalog.

### Consequences
- The catalog implementer transcribes the machine summary in `hpc-ai-hardware-catalog.md` section 5b.
- NIC modes are per technology and per cage, so the same NIC can offer different speeds in InfiniBand and Ethernet.
- A future mixed-speed milestone must revisit rule 1 and the lane-speed rule.
- Dell PDFs return 403 to default scripted fetches but can be fetched with a browser User-Agent; prefer the Dell-hosted URL when reachable.

### Amendment 2026-11-29
- Dual-port NICs are sized with every port cabled: a 2-port card (for example P2100G or CX7-2P-200) adds two links per node and is billed two cages of NIC optics.
- Fiber breakout is counted as one cable per link (parked; shared breakout cables are not modelled).
- `optics@25` joins the unverified reach set: reach at 25G lanes depends on the optic type (SR4 100 m vs DR 500 m).
- Cabled cages per NIC are configurable (`cabledCagesPerNic`, default all cages); links and NIC optics scale with the cabled count.

---

> Source: `docs/adr/0029-hpc-multi-plane-fabrics.md`

## ADR-0029: HPC Multi-Plane Fabrics

### Status
Accepted

### Date
2026-11-29

### Context
Current NICs split their bandwidth into several links, each wired to an independent fabric (a plane). NVIDIA documents 1, 2 or 4 planes for ConnectX-8 on Spectrum-X, and reference architectures use two 400G planes per 800G NIC (reference catalog section 5c). Presales needs to size such fabrics. Research found no vendor document for planes on InfiniBand, on Broadcom Thor, or for 8 planes.

### Decision
1. **Multiplier model.** A fabric gets `planes` P. One plane is sized as today, on per-plane endpoints `nodes × linksPerNode / P`. Switches, UFM appliances, and the upper tiers are that plane's result times P. Levels, down, up and oversubscription are per plane, hence identical across planes.
2. **Plane set.** P is 1, 2, 4 or 8; absent means 1. 1, 2 and 4 are sourced; 8 is a sizing allowance without a vendor document.
3. **Uneven split.** If `linksPerNode` is not divisible by P, the blocking violation `HPC_PLANE_SPLIT_UNEVEN` is raised and the fabric is not sized. Never round.
4. **UFM per plane.** Each InfiniBand plane is its own subnet, so the internal-SM rule applies to the per-plane endpoints, and UFM appliances are counted per plane.
5. **NIC-cage rule for optics.** Node-leaf transceivers and copper cables are counted on the physical NIC cages (`nodes × nicsPerNode × cabledCages`) and are not multiplied by P. Node-leaf links total `nodes × linksPerNode`.
6. **One-plane topology.** P = 1 changes nothing: every existing result stays identical.
7. **No new NIC modes.** Every sourced configuration is already expressed by the catalog's breakout modes.

### Rejected approaches
- **Explicit plane instances** (a list of per-plane fabric objects): heterogeneous planes are out of scope, so identical planes would duplicate the same inputs and drift apart.
- **Planes as fabric roles** (each plane a separate fabric in the input): breaks the one-link-speed-per-fabric model (ADR-0028), duplicates NIC selection, and loses the single per-fabric BOM.

### Consequences
- The persisted input stays backward compatible (`planes` optional, store version unchanged).
- Heterogeneous planes, adding planes in a later phase, routing/SHARP and rail grouping are out of scope.
- Plane counts for InfiniBand and Broadcom are modelled but unsourced; revisit when vendors publish them.
