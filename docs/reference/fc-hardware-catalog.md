# Reference — Fibre Channel Hardware Catalog (Brocade / Broadcom)

**Purpose:** sourced reference for the FC SAN and converged modes, and source of truth for the `verified` / `sourceUrl` fields of `src/domain/catalog/brocade.ts`.
**Updated:** 2026-11-30
**Marks:**
- ✅ official: Broadcom product brief or data sheet (docs.broadcom.com).
- ⚠️ third party, or an official source only partly confirmed.
- ❌ not published, or not found.

**Verdict** (per model): ✅ every datasheet figure NetStack uses matches. ⚠️ at least one is contradicted by the official brief (see `discrepancies-2026-11-30.md`). Catalog numbers are not changed here.

Power figures in Broadcom briefs depend on the optics fitted and the fan speed. The briefs give a maximum and a typical value per configuration, quoted below. `maxIslPorts` is a NetStack sizing value (ADR-0010), not a datasheet field: it is compared with the ICL port count only where the brief states one, and it is left out of the verdict otherwise.

## How NetStack sizes

Ports are bought in PODs on top of the base ports (fixed switches) or as blades (directors), and ISLs follow the fan-in ratio. See [ADR-0009](../adr/0009-fc-parallel-domain-isolation.md) and [ADR-0010](../adr/0010-fc-isl-fan-in-ratio.md), and [ADR-0012](../adr/0012-hardware-catalog-extensibility.md) for JSON overrides (no source, ⚠️).

## 1. Fixed switches

| Model | Gen / speed | Total ports | Base / POD (catalog) | U | Max power (catalog) | Typical power (catalog) | Verdict |
|---|---|---|---|---|---|---|---|
| G710 | 7 / 64G | 24 ✅ | 8 / 8 ✅ | 1 ✅ | 150 W ⚠️ (brief: 105 W) | not in catalog (brief: 65 W at 12 ports, 85 W at 24) | ⚠️ |
| G720 | 7 / 64G | 64 ✅ (48 SFP+ + 8 SFP-DD) | 24 / 8 ✅ | 1 ✅ | 700 W ⚠️ (brief: 349 W) | 349 W ⚠️ (brief: 155 W with 32 optics, 252 W with 64) | ⚠️ |
| G730 | 7 / 64G | 128 ✅ (96 SFP+ + 16 SFP-DD) | 48 / 8 ⚠️ (brief: two 24-port SFP+ PODs and one 32-port SFP-DD POD) | 2 ✅ | 1,100 W ⚠️ (brief: 969 W) | 969 W ⚠️ (brief: 515 W with 64 optics, 675 W with 128) | ⚠️ |
| 7850 | 7 / 64G | 24 ✅ (8 SFP+ + 8 SFP-DD, 2 lanes each) + 16×1/10/25GbE + 2×100GbE | 24 / all enabled ✅ | 1 ✅ | 200 W ⚠️ (brief: 585 W) | not in catalog (brief: 366 to 450 W) | ⚠️ |
| G820 | 8 / 128G | 56 ✅ | 24 / 8 ✅ | 1 ✅ | 650 W ⚠️ (brief: 478 W) | 336 W ✅ (brief: 336 W with 56 optics, 50% traffic) | ⚠️ |

Sources (Broadcom product briefs, all read as PDFs):
- G710: https://docs.broadcom.com/doc/G710-Switch-PB
- G720: https://docs.broadcom.com/doc/G720-Switch-PB (the catalog comment says the G720 POD is 8 ports: the brief gives three 8-port SFP+ PODs plus one 16-port SFP-DD POD, so 8 holds for SFP+).
- G730: https://docs.broadcom.com/doc/G730-Switch-PB
- 7850: https://docs.broadcom.com/doc/7850-Extension-PB (24 FC ports: 8 physical SFP+ and 8 physical SFP-DD; 16 ports of 1/10/25GbE and 2 of 100GbE; the catalog's 18 WAN ports match).
- G820: https://docs.broadcom.com/doc/G820-Switch-PB (56×128G SFP+, 24-port base, four 8-port PODs; 1.72 in high; 262 W typical with 28 optics).

## 2. Directors

| Model | Gen / speed | Blades | Data ports | U | ICL ports (catalog `maxIslPorts`) | Max power (catalog) | Verdict |
|---|---|---|---|---|---|---|---|
| X7-4 | 7 / 64G | 4 × FC64-64 ✅ | 256 ✅ (192 with FC64-48 blades) | 8 ✅ | 16 ✅ (brief: 16 UltraScale ICL) | 2,000 W ⚠️ (brief: 2,277 W with 192 ports, 2,409 W with 256) | ⚠️ |
| X7-8 | 7 / 64G | 8 × FC64-64 ✅ | 512 ✅ | 14 ✅ | 32 ✅ (brief: 32) | 4,000 W ⚠️ (brief: 4,700 W with 384 ports, 4,964 W with 512) | ⚠️ |
| X8-4 | 8 / 128G | 4 × FC128-48 ✅ | 192 ✅ | 9 ✅ | 16 ⚠️ (brief: 8 UltraScale ICL) | 2,000 W ⚠️ (brief: typical 1,946 W, max 3,571 W) | ⚠️ |
| X8-8 | 8 / 128G | 8 × FC128-48 ✅ | 384 ✅ | 14 ✅ | 32 ⚠️ (brief: 16) | 4,000 W ⚠️ (brief: typical 4,000 W, max 7,233 W) | ⚠️ |

Sources:
- X7: https://docs.broadcom.com/doc/X7-Director-PB (X7-8 14U, X7-4 8U; max power by configuration at 200 to 240 VAC).
- X8: https://docs.broadcom.com/doc/X8-Director-PB (X8-8 14U, 8 slots, 384 ports, 16 UltraScale ICL; X8-4 9U, 4 slots, 192 ports, 8 UltraScale ICL; six or four 3000 W PSUs). The catalog TODOs on X8-4 and X8-8 `maxPowerW` are answered: the catalog values (2,000 W and 4,000 W) are close to the brief's typical figures (1,946 W and 4,000 W), not its maximums.
- Gen 8 overview: https://docs.broadcom.com/doc/brocade-gen8-sb (G820, X8-4, X8-8 availability announced 2025-11-19).

## 3. Optics

| Catalog entry | Speed | Form factor | Wavelength | Reach (OM4) | Source | Verdict |
|---|---|---|---|---|---|---|
| FC-32G-SW-SFP28 | 32G | SFP28 ⚠️ (Broadcom calls the module "32Gb/s SWL SFP+") | 850 nm ⚠️ (not stated in the brief; the 64G brief says 850 nm for SWL) | 100 m ✅ (OM3 70 m) | https://docs.broadcom.com/doc/GA-DS-2048 | ⚠️ |
| FC-64G-SW-SFP+ | 64G | SFP+ ✅ | 850 nm ✅ | 100 m ✅ (OM3 70 m) | https://docs.broadcom.com/doc/Brocade-64G-SWL-SFP+-Transceiver-Product-Brief | ✅ |
| FC-128G-SW-SFP+ | 128G | SFP+ ✅ (listed as "128G FC SFP+ SWL", https://docs.broadcom.com/doc/GA-MX-460; G820 brief lists 128G SWL, LWL, ELWL) | 850 nm ❌ | 100 m ❌ (no Broadcom reach figure found; FC-PI-8 text not read) | https://docs.broadcom.com/doc/G820-Switch-PB | ❌ |

The 32G and 64G briefs state reach as 0.5 m to 100 m on OM4, OM4+ and OM5 at that speed, and 0.5 m to 70 m on OM3.

## 4. Choosing the transceiver per link

Marks as above (✅ Broadcom document, ⚠️ secondary, ❌ not found). The PDF shows no marks.

### 4.1 Reading the name (glossary)

| Piece | Meaning |
|---|---|
| SW / SWL / SN | Short wave: 850 nm laser on multimode fiber, duplex LC |
| LW / LWL | Long wave: 1310 nm laser on single-mode fiber, 10 km, duplex LC |
| ELWL | Extended long wave: 1310 nm, single-mode, 25 km |
| SFP+ / SFP28 | Pluggable cage; Brocade 32G and 64G modules are SFP+ size (Broadcom names the 32G module SFP+, discrepancy list) |
| SFP-DD / QSFP | Higher-density cages for 128G (4 lanes in the SW4 variant) |
| OM3 / OM4 / OM5 / OS2 | Fiber grades: see the Ethernet catalog section 4.2. FC uses the same fibers; OS2 is the single-mode grade for LWL and ELWL |
| FC-PI-n | The Fibre Channel physical interface standard (FC-PI-6 32G, FC-PI-7 64G, FC-PI-8 128G) that defines reach |

FC is always serial LC duplex: no MPO and no breakout on the SAN side of NetStack.

### 4.2 Reach per speed and fiber

| Speed | SWL, OM3 | SWL, OM4 / OM5 | LWL, OS2 | ELWL, OS2 | Mark | Source |
|---|---|---|---|---|---|---|
| 16G | 100 m | 125 m | 10 km | 25 km | ⚠️ (reach), ✅ ELWL exists (BC-16-ELWL-SFP-PB) | https://en.wikipedia.org/wiki/Fibre_Channel ; https://docs.broadcom.com/doc/BC-16-ELWL-SFP-PB |
| 32G | 70 m | 100 m | 10 km | 25 km | ✅ SWL (GA-DS-2048); ✅ ELWL exists | https://docs.broadcom.com/doc/GA-DS-2048 ; https://docs.broadcom.com/doc/32G-SFP-ELWL-25k-PB |
| 64G | 70 m | 100 m | 10 km | 25 km | ✅ SWL, ELWL (briefs); LWL 10 km ✅ (AFCT-57H5MZ data sheet title) | https://docs.broadcom.com/doc/Brocade-64G-SWL-SFP+-Transceiver-Product-Brief ; https://docs.broadcom.com/doc/64G-SFP-ELWL-25km-PB ; https://docs.broadcom.com/doc/AFCT-57H5MZ-DS |
| 128G | ❌ not found | 100 m ⚠️ (Wikipedia "0-100 m"; no Broadcom figure) | ❌ SWL/LWL/ELWL listed in the G820 brief, reach not read | ❌ | ❌ | https://docs.broadcom.com/doc/G820-Switch-PB ; https://en.wikipedia.org/wiki/Fibre_Channel |

The Broadcom 32G and 64G briefs read in this guide were only partly machine-readable; the OM3 70 m / OM4 100 m figures are those already recorded in section 3.

### 4.3 The rule NetStack applies

- SWL on OM4 when the distance is at most the `FC_OPTICS_CATALOG` reach at that speed (100 m at 32G, 64G and 128G): for example "64G SWL, OM4, LC duplex".
- Otherwise "64G LWL, OS2, LC duplex", 10 km. ELWL (25 km) is not selected automatically: it is a quotation option for inter-site ISLs beyond 10 km.
- If the input has no distance, the row shows the reach only.
- The 128G reach of 100 m is unverified (discrepancy #23).
