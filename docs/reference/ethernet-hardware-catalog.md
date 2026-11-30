# Reference — Ethernet Hardware Catalog (Dell PowerSwitch + cables)

**Purpose:** sourced reference for the Ethernet and 3-tier modes, and source of truth for the `verified` / `sourceUrl` fields of `src/domain/catalog/hardware.ts` and `cables.ts`.
**Updated:** 2026-11-30
**Marks:**
- ✅ official: a vendor datasheet, spec sheet, installation guide or Dell product page, or an IEEE document. A vendor PDF read from a mirror counts as ✅ when the Dell URL is cited too (same rule as `hpc-ai-hardware-catalog.md`).
- ⚠️ third party, secondary source, or an official source that is only partly confirmed.
- ❌ not published.

**Verdict** (per model): ✅ every figure NetStack uses matches an official source. ⚠️ at least one figure is contradicted by an official source or rests on a secondary source. Contradictions are listed in `discrepancies-2026-11-30.md`. Catalog numbers are not changed by this document.

Dell PDFs on dell.com and delltechnologies.com return HTTP 403 to automated fetches. Where noted, the text was read from `dl.dell.com` or from a mirror of the same Dell document.

## How NetStack sizes

Racks, leafs (2 per rack), spines (`max(2, ceil(leafs / 32))`, ADR-0011) and OOB ports are computed from these port counts. Power feeds the BOM power total. See [ADR-0001](../adr/0001-leaf-spine-architecture.md), [ADR-0011](../adr/0011-spine-minimum-two.md) and [ADR-0012](../adr/0012-hardware-catalog-extensibility.md) (JSON overrides have no source and count as ⚠️).

## 1. Dell PowerSwitch S5200-ON and S3248T-ON

| Model | Ports (NetStack) | Max power (catalog) | Typical power (catalog) | Switching capacity (catalog) | U | Verdict |
|---|---|---|---|---|---|---|
| S5248F-ON | 48×25G SFP28 + 4×100G QSFP28 (+2 QSFP28-DD) ✅ | 647 W ✅ | 310 W ⚠️ (spec sheet 310, Dell setup guide 420) | 2.0 Tbps ✅ | 1 ✅ | ⚠️ |
| S5232F-ON | 32×100G QSFP28 (+2 SFP+) ✅ | 635 W ✅ | 360 W ⚠️ (spec sheet 360, Dell setup guide 490) | 3.2 Tbps ✅ | 1 ✅ | ⚠️ |
| S5224F-ON | 24×25G SFP28 + 4×100G QSFP28 ✅ | 455 W ✅ | not in catalog | 1.08 Tbps ✅ | 1 ✅ | ✅ |
| S5212F-ON | 12×25G SFP28 + 3×100G QSFP28 ✅ | 304 W ✅ | not in catalog | 1.08 Tbps ✅ | 1 (half-width) ✅ | ✅ |
| S5296F-ON | 96×25G SFP28 + 8×100G QSFP28 ✅ | 893 W ✅ | not in catalog | 6.4 Tbps ⚠️ (spec sheet 3.2 Tbps, 6.4 is full duplex) | 2 ✅ | ⚠️ |
| S3248T-ON | 48×1G RJ45 + 4×10G SFP+ (+2×100G QSFP28) ✅ | 550 W ⚠️ (Dell page 212 W; 550 W is the optional PSU rating) | not in catalog | not in catalog | 1 ✅ | ⚠️ |

Sources:
- S5200-ON spec sheet (ports, capacity, max and typical power, form factor): https://www.delltechnologies.com/asset/en-in/products/networking/technical-support/dell_emc_networking-s5200_on_spec_sheet.pdf (text read from mirror https://www.netsolutionworks.com/datasheets/dell_emc_networking-s5200_on_spec_sheet.pdf).
- S5200F-ON setup guide (max power, typical power, height, per model): https://dl.dell.com/topicspdf/s5200f-on_setup_pub_en-us.pdf ✅. It gives typical power 420 W (S5248F), 490 W (S5232F), 607 W (S5296F), 280 W (S5224F), 208 W (S5212F), which differs from the spec sheet. Max power is the same in both documents.
- S3248T-ON: https://www.dell.com/en-us/shop/ipovw/networking-s3248t-on ✅ (48×RJ45, 4×10G SFP+, 2×100G QSFP28 rear uplinks, "Power consumption max (watts): 212", optional 550 W PSU). No spec sheet PDF was reachable, so the form factor of 1U rests on the listed 1.71 in height.

Notes:
- S5248F-ON uplink: the catalog sizes 4×100G to spine and keeps 2×QSFP28-DD as `additionalUplinkPorts`. The spec sheet lists 4×QSFP28 and 2×QSFP28-DD (✅).
- S5232F-ON is the same switch as in `hpc-ai-hardware-catalog.md` section 3.

## 2. Dell PowerSwitch Z9000-series (100G / 400G)

| Model | Ports | Max power (catalog) | Typical power (catalog) | Capacity (catalog) | U | Verdict |
|---|---|---|---|---|---|---|
| Z9264F-ON | 64×100G QSFP28 (+2 SFP+) ✅ | 750 W ✅ | 340 W ✅ | 12.8 Tbps full duplex ✅ | 2 ✅ | ✅ |
| Z9332F-ON | 32×400G QSFP56-DD (+2 SFP+) ✅ | 1,500 W ⚠️ (spec sheet 1,500; Dell install guide 1,244.86) | 900 W ⚠️ (spec sheet 900; install guide 1,004) | 25.6 Tbps full duplex ✅ | 1 ✅ | ⚠️ |
| Z9432F-ON | 32×400G ✅ (Dell Quick Reference Guide) | 1,404 W ⚠️ (Dell setup guide 1,362) | 900 W ✅ | 25.6 Tbps ⚠️ (not on the pages read; 32×400G×2) | 1 ✅ | ⚠️ |

Sources:
- Z9264F-ON: https://www.delltechnologies.com/asset/en-vn/products/networking/technical-support/dell-emc-networking-z9264-on-spec-sheet.pdf (read from mirror https://andovercg.com/datasheets/dell-emc-networking-z9264-on-spec-sheet.pdf): 2RU, 12.8 Tbps, max 750 W, typical 340 W.
- Z9332F-ON: install guide https://dl.dell.com/content/manual52104333-dell-emc-powerswitch-z9332f-on-installation-guide-march-2022.pdf (1U, 32×400G QSFP56-DD, max 1,244.86 W, typical 1,004 W) and spec sheet mirror https://isp-tech.ru/data/dell/dell-z9332f-ON_datasheet.pdf (1500 W max, 900 W typical, 25.6 Tbps full duplex). The two Dell documents disagree.
- Z9432F-ON: setup guide https://dl.dell.com/topicspdf/networking-z9432f-on_Setup-Guide_en-us.pdf (height 43 mm, max 1,362 W with 28×15 W and 4×20 W optics, typical 900 W); ports from the Dell Networking Quick Reference Guide, June 2026 v2.1 (https://webobjects2.cdw.com/is/content/CDW/cdw/on-domain-ca/brand/dell-technologies/july-2026/aug-2026-dell-networking-spec-sheet.pdf), which lists 1,404 W max. The Dell product page (https://www.dell.com/en-us/shop/ipovw/networking-z9432f-on) lists "1RU Fixed ports" and 5.2 Bpps only.

Z-series ports are symmetric: the uplink/downlink split is logical (the engine computes it). Capacity here is the full-duplex figure Dell uses for the Z9000 series; the S5200 rows use the half-duplex figure (see the S5296F discrepancy).

## 3. Cables (generic classes)

| Class | Catalog figure | Source | Mark | Verdict |
|---|---|---|---|---|
| DAC | 25G: 3 m; 100G: 5 m (`maxDistanceM` 3) | IEEE 802.3by objectives: 25G twin-ax "at least 3 m" (CR-S) and "at least 5 m" (CR): https://www.ieee802.org/3/by/P802_3by_Objectives.pdf. 100G 5 m: IEEE 802.3bj 100GBASE-CR4 "at least 5 m", read only in a secondary glossary, https://standards.ieee.org/ieee/802.3bj/ | 25G ✅, 100G ⚠️ | ⚠️ |
| AOC | 30 m | No IEEE clause defines AOC reach; it is set by the vendor. Dell 25G SFP28 AOC listings seen go up to 10 m (https://www.dell.com/en-us/shop/dell-networking-cable-sfp28-to-sfp28-25gbe-active-optical-optics-included-10-meter/apd/470-acik/pc-accessories). No Dell 30 m figure found. | ❌ | ❌ |
| Fiber | 10,000 m | IEEE 802.3cc 25GBASE-LR and 802.3ba/bj 100GBASE-LR4, 10 km on single-mode, taken from secondary tables (https://standards.ieee.org/ieee/802.3by/6024/ covers 802.3by only; clause text not read) | ⚠️ | ⚠️ |

The 25G DAC value of 3 m is the shorter of the two IEEE objectives, so the catalog is conservative, not wrong. The 5 m figure applies to 100G only.
