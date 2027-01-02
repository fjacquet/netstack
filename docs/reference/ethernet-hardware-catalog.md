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
| DAC | 25G: 3 m; 100G: 5 m; 400G: 2 m (`maxDistanceM` 3) | IEEE 802.3by objectives: 25G twin-ax "at least 3 m" (CR-S) and "at least 5 m" (CR): https://www.ieee802.org/3/by/P802_3by_Objectives.pdf. 100G 5 m: IEEE 802.3bj 100GBASE-CR4 "at least 5 m", read only in a secondary glossary, https://standards.ieee.org/ieee/802.3bj/ | 25G ✅, 100G ⚠️ | ⚠️ |
| AOC | 30 m | No IEEE clause defines AOC reach; it is set by the vendor. Dell 25G SFP28 AOC listings seen go up to 10 m (https://www.dell.com/en-us/shop/dell-networking-cable-sfp28-to-sfp28-25gbe-active-optical-optics-included-10-meter/apd/470-acik/pc-accessories). No Dell 30 m figure found. | ❌ | ❌ |
| Fiber | 10,000 m | IEEE 802.3cc 25GBASE-LR and 802.3ba/bj 100GBASE-LR4, 10 km on single-mode, taken from secondary tables (https://standards.ieee.org/ieee/802.3by/6024/ covers 802.3by only; clause text not read) | ⚠️ | ⚠️ |

The 25G DAC value of 3 m is the shorter of the two IEEE objectives, so the catalog is conservative, not wrong. The 5 m figure applies to 100G only. The 400G figure (⚠️) is the 2 m listed for 50G lanes in `connectors-optics-cables.md`, already used by HPC mode.

## 4. Choosing the transceiver per link

Marks as above: ✅ official vendor or IEEE document, ⚠️ secondary source (Wikipedia tables of the IEEE clauses, reseller), ❌ not found. The PDF shows no marks.

### 4.1 Reading the name (glossary)

| Piece | Meaning | Example |
|---|---|---|
| Speed number | Line rate of the link | 25G, 100G |
| S / SR | Short reach: 850 nm laser on multimode fiber (MMF) | 25GBASE-SR |
| L / LR | Long reach: 1310 nm laser on single-mode fiber (SMF), 10 km | 25GBASE-LR |
| D | 500 m on SMF, one lane per direction (parallel) | 100GBASE-DR |
| F | 2 km on SMF | 100GBASE-FR1 |
| E | Extended: 40 km | ER |
| R | IEEE naming: 64B/66B block encoding (not "reach"; S and L give the reach) | the R in SR, LR |
| 4 (SR4, LR4) | Four lanes: four fibers per direction (SR4) or four wavelengths on one fiber pair (LR4) | 100GBASE-SR4 |
| Serial vs parallel | Serial: one lane, 2 fibers, LC duplex. Parallel: several lanes, one fiber each, MPO | 25G SR serial; 100G SR4 parallel |
| Breakout | One high-speed port split into several slower ones, with a fan-out cable | 100G QSFP28 to 4×25G SFP28 |

### 4.2 Fiber grades

| Grade | Core | Bandwidth at 850 nm | Typical jacket | Use |
|---|---|---|---|---|
| OM3 | 50 µm MMF | 2000 MHz·km | aqua | 25G SR 70 m; 100G SR4 70 m |
| OM4 | 50 µm MMF | 4700 MHz·km | aqua (or violet) | 25G SR 100 m; 100G SR4 100 m: the NetStack default |
| OM5 | 50 µm MMF | 4700 MHz·km at 850 nm, plus 953 nm | lime | Same reach as OM4 for SR optics; helps only wavelength-multiplexed (SWDM) optics |
| OS2 | 9 µm SMF | not applicable (attenuation 0.4 dB/km, 1310 nm) | yellow | LR, LR4, DR, FR: 500 m to 10 km |

Sources: bandwidth values ✅/⚠️ CommScope fact file https://commscope.com/insights/the-enterprise-source/multimode-fiber-the-fact-file and Cisco OM4/OM5 note https://cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/diff-om4-om5-multimode-fiber-wp.html (⚠️ secondary to TIA-568 and IEC 60793). Jacket colours are convention, not mandatory (⚠️; the OM4 violet and OM5 lime split is the common one).

### 4.3 Reach per speed and medium

| Speed | Medium | Fiber | Connector | Reach | Mark | Source |
|---|---|---|---|---|---|---|
| 25G | Passive DAC (25GBASE-CR-S / CR) | copper twinax | SFP28 | 3 m (CR-S) / 5 m (CR) | ✅ / ⚠️ | https://www.ieee802.org/3/by/P802_3by_Objectives.pdf ; https://en.wikipedia.org/wiki/25_Gigabit_Ethernet |
| 25G | AOC | MMF built in | SFP28 | 10 m (Dell lists 7 and 10 m) | ✅ | https://www.dell.com/en-us/shop/dell-networking-cable-sfp28-to-sfp28-25gbe-active-optical-optics-included-10-meter/apd/470-acik/pc-accessories |
| 25G | SR optic | OM3 / OM4 | LC duplex | 70 m / 100 m | ⚠️ / ✅ (Dell SR optic "up to 100 m") | https://en.wikipedia.org/wiki/25_Gigabit_Ethernet ; https://www.dell.com/en-hk/work/shop/dell-networking-transceiver-25gbe-sfp28-sr-no-fec-mmf-duplex-lc/apd/407-bbxu/networking |
| 25G | LR optic | OS2 | LC duplex | 10 km | ⚠️ | https://en.wikipedia.org/wiki/25_Gigabit_Ethernet |
| 100G | Passive DAC (100GBASE-CR4) | copper twinax | QSFP28 | 5 m | ⚠️ | https://en.wikipedia.org/wiki/100_Gigabit_Ethernet |
| 100G | AOC | MMF built in | QSFP28 | 30 m (Dell 470-ABPJ); NVIDIA lists up to 100 m | ✅ | https://dell.com/en-in/shop/dell-networking-cable-qsfp28-to-qsfp28-100gbe-active-optical-cable-optics-included-30-meter/apd/470-abpj/wifi-and-networking ; connectors-optics-cables.md section 2b |
| 100G | SR4 optic | OM3 / OM4 | MPO-12 (8 fibers used) | 70 m / 100 m | ⚠️ (one vendor page says 150 m on OM4; see discrepancies #24) | https://en.wikipedia.org/wiki/100_Gigabit_Ethernet |
| 100G | LR4 optic | OS2 | LC duplex | 10 km | ⚠️ | https://en.wikipedia.org/wiki/100_Gigabit_Ethernet |
| 100G | DR / FR1 (single wavelength, QSFP28 DR/FR) | OS2 | LC duplex | 500 m / 2 km | ⚠️ | https://en.wikipedia.org/wiki/100_Gigabit_Ethernet |
| 1G | RJ45 (OOB) | Cat6 copper | RJ45 | 100 m | *(std)* IEEE 802.3ab | |
| VLT | QSFP28-DD passive DAC | copper | QSFP28-DD | 1 m, adjacent switches | ⚠️ not re-sourced here | |

### 4.4 Connectors and breakout

| Connector | Fibers | Used by | Notes |
|---|---|---|---|
| LC duplex | 2 (one transmit, one receive) | 25G SR, 25G LR, 100G LR4, DR, FR1, FC | Serial or wavelength-multiplexed: all lanes share one fiber pair |
| MPO-12 | 12 positions, 8 used for SR4 (4 transmit, 4 receive) | 100G SR4 | Parallel; polarity must be matched end to end (type B for SR4) |
| MPO-16 | 16 | 800G SR8/DR8 | HPC only, see connectors-optics-cables.md |
| Breakout | 1 port to 4 | 100G SR4 to 4×25G SR over an MPO-to-4×LC harness; or 100G DAC/AOC breakout | Reduces switch ports: one 100G cage serves 4 servers |

### 4.5 Copper, AOC or optics

| Choice | Strength | Limit | Pick when |
|---|---|---|---|
| Passive DAC | Cheapest, lowest power, no latency penalty | 3 m at 25G, 5 m at 100G | Server and leaf in the same rack (top of rack) |
| AOC | Cable with optics fixed, no separate transceiver; light | 10 m at 25G, 30 m at 100G; cannot be re-used on another medium | Middle of row, a few metres beyond DAC |
| Optics + structured fiber | Longest reach, patch panels, reusable fiber plant | Highest cost and power; fiber grade must match | End of row, between rows, any run beyond AOC reach |

### 4.6 The rule NetStack applies (PDF connectivity table)

- `DAC`: "Passive DAC", reach `CABLE_CATALOG.DAC.maxDistanceBySpeed[speed]` (25G 3 m, 100G 5 m, 400G 2 m). Beyond that, the row says the distance exceeds copper reach.
- `AOC`: "AOC", reach 30 m. The catalog value is correct for 100G but not for 25G (discrepancy #22).
- `fiber`: distance up to 100 m on OM4 gives "25G SR, OM4, LC duplex" or "100G SR4, OM4, MPO-12". Longer gives "25G LR, OS2, LC duplex" or "100G LR4, OS2, LC duplex", 10 km.
- VLT: "QSFP28-DD passive DAC", 1 m. OOB: "1G RJ45, Cat6", 100 m.
- Engine counts do not change; the rule names the part only.
