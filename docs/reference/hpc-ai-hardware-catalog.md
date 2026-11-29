# Reference — HPC / AI Hardware Catalog (Dell + NVIDIA)

**Purpose:** quick reference for presales, and source of truth for the app catalog (`src/domain/catalog/hpc.ts`).
**Updated:** 2026-11-29
**Verification column:**
- ✅ means the figure comes from an official vendor document (NVIDIA docs, Dell spec sheet or quick reference guide, Broadcom product brief). A vendor-authored PDF retrieved from a mirror counts as ✅ (both URLs cited; see ADR-0028).
- ⚠️ means it comes only from an OEM or reseller page.
- ❌ means no spec is published yet.

Connectors, optics and cables are covered in the companion reference: `connectors-optics-cables.md`.

---

## 1. NVIDIA InfiniBand switches

| Model | Gen | Logical ports | Cages | U | Throughput | Typical power | Max power | SM | ✔ |
|---|---|---|---|---|---|---|---|---|---|
| QM9700 | NDR | 64×400G (128×200G split) | 32 OSFP (twin-port) | 1U | 51.2 Tb/s | 720 W (passive) | 1,660 W (active cables) | Internal, **up to 2,000 nodes** | ✅ |
| QM9790 | NDR | 64×400G | 32 OSFP | 1U | 51.2 Tb/s | 720 W | 1,660 W | External (UFM) | ✅ |
| Q3200-RA | XDR | 72×800G (2 independent switches × 36) | 36 OSFP224 | 2U | — | 862 W (passive) | 3,486 W (active) | *(verify)* | ✅ |
| Q3400-RA | XDR | 144×800G | 72 OSFP224 (twin-port) | 4U | 115.2 Tb/s | 2,900 W (passive) | 7,000 W (active) | *(verify)* | ✅ |
| Q3400-RD | XDR | 144×800G (assumed, as Q3400-RA) | 72 OSFP224 (twin-port, assumed) | 4U (assumed) | — | — | — | *(verify)* | ⚠️ named only in the DGX GB300 SuperPOD RA (144-port); no NVIDIA hardware page found, variant difference from RA unknown |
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

## 2. NVIDIA Spectrum-X Ethernet switches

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

## 3. Dell PowerSwitch (Enterprise SONiC)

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

## 4. NVIDIA NICs (adapters)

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

### 4b. Broadcom Ethernet NICs (Ethernet only)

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

## 5. GPU node and rack platforms (inputs, not BOM lines)

| Platform | Backend NICs | Frontend | Notes | ✔ |
|---|---|---|---|---|
| HGX B300 | 8× ConnectX-8 (1:1 GPU), ~6.4 Tb/s per node | 1–2 BlueField-3 | | ✅ (NVIDIA RA) |
| HGX B200 | ConnectX-7 400G (count not confirmed, likely 8) | BlueField-3 | | ⚠️ |
| GB300 NVL72 | 18 trays × 4 ConnectX-8 | 2×SN5600 per rack (CPU + storage), 2×400G per node | rack up to 142 kW, ~85% liquid; OOB 3×1G per tray | ✅ / ⚠️ ports per CX-8 |
| HPC CPU node | 1 HCA (user-confirmed) | 1–2 Ethernet | | user |

## 5b. Machine summary (transcribed by the catalog implementer)

Decision (coordinator, 2026-11-29): one link speed per fabric. 1.6T switches are used as 800G (and slower breakouts); **1600 is cage capacity only, never a link speed**, so it is not in any portsPerCage. Mixed-speed uplinks are future work. Blank = not sourced (do not invent). `verified` is true only for ✅.

### Switches

| model | vendor | tech | cages | portsPerCage (speed:links) | laneGbps | U | verified | source URL |
|---|---|---|---|---|---|---|---|---|
| SB7800 | nvidia | infiniband | 36 QSFP28 | 100:1 | 25 | 1 | true | https://network.nvidia.com/files/doc-2020/pb-sb7800.pdf |
| QM8700 | nvidia | infiniband | 40 QSFP56 | 200:1, 100:2 | 50 | 1 | true | https://networking-docs.nvidia.com/qm87xx/public-view (manual PDF: https://docs.nvidia.com/networking/display/qm87xx-1u-hdr-200gb-s-infiniband-switch-systems-user-manual.pdf) |
| QM8790 | nvidia | infiniband | 40 QSFP56 | 200:1, 100:2 | 50 | 1 | true | same as QM8700 |
| QM9700 | nvidia | infiniband | 32 OSFP | 400:2, 200:4 | 100 | 1 | true | https://docs.nvidia.com/networking/display/QM97X0PUB/Specifications |
| QM9790 | nvidia | infiniband | 32 OSFP | 400:2, 200:4 | 100 | 1 | true | same |
| Q3400-RA | nvidia | infiniband | 72 OSFP224 | 800:2 | 200 | 4 | true | https://networking-docs.nvidia.com/xdrswitcheshw/1.6/specifications |
| Q3400-RD | nvidia | infiniband | 72 OSFP224 | 800:2 | 200 | 4 | false | https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf |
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

### NICs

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

## 5c. Multi-plane configurations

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

## 6. Sources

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
