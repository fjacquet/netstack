# Reference — HPC / AI Hardware Catalog (Dell + NVIDIA)

**Purpose:** quick reference for presales, and source of truth for the app catalog (`src/domain/catalog/hpc.ts`).
**Updated:** 2026-11-28
**Verification column:**
- ✅ means the figure comes from an official vendor document (NVIDIA docs, Dell spec sheet).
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
| Q3450-LD | XDR, CPO | 144×800G | Co-packaged optics | — | 115.2 Tb/s | — | — | — | ⚠️ liquid-cooled; NVIDIA planned early 2026 |

Notes:
- Q3200-RA is not offered in the NetStack catalog: it is two independent 36-port switches in one chassis, not one 72-port fabric switch, so the radix-based fat-tree sizing does not apply.
- The power gap between passive and active cabling is large (Q3400: 2.9 kW → 7 kW). The cabling choice changes the power budget.
- Liquid-cooled and 48 VDC bus-bar variants exist with other ratings. Do not mix them with the -RA air-cooled models.
- The ~2,000-node internal SM limit is official (QM97xx manual). No official UFM node limit was found.

## 2. NVIDIA Spectrum-X Ethernet switches

| Model | ASIC | Ports | U | Throughput | Typical power | PSU | Airflow | ✔ |
|---|---|---|---|---|---|---|---|---|
| SN5600 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 940 W (passive) | 2 (1+1) | C2P | ✅ |
| SN5610 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 900 W (passive), 2.08 kW (64 optics) | 4 (2+2) | C2P (Lenovo says reverse only) | ✅ / ⚠️ airflow |
| SN6810 | Spectrum-6, CPO | 128×800G | — | 102.4 Tb/s | — | — | — | ⚠️ 2H26 |
| SN6800 | Spectrum-6 ×4, CPO | 512 ports | 5U | 409.6 Tb/s | — | — | liquid | ⚠️ 2H26 |

## 3. Dell PowerSwitch (Enterprise SONiC)

| Model | ASIC | Ports | U | Typical power | Max | Status | ✔ |
|---|---|---|---|---|---|---|---|
| Z9332F-ON | — | 32×400G QSFP-DD | 1U | 900 W | 1,500 W | In NetStack catalog | (existing) |
| Z9432F-ON | — | 32×400G QSFP-DD | 1U | 900 W | 1,404 W | In NetStack catalog | (existing) |
| Z9864F-ON | Tomahawk 5, 51.2 Tb/s | 64×800G **OSFP112**; breakout to 100/200/400G, max 320 ports; + 2×SFP+ | 2U | 1,500 W (DAC, 100% load) | 2,848 W utilized | Shipping | ✅ |
| Z9964F-ON | Tomahawk 6, 102.4 Tb/s | 64×1.6TbE (also 100/200/400/800G) | ❌ | ❌ | ❌ | Announced SC25, GA 2H26 | ⚠️ (Dell blog only) |
| Z9964FL-ON | Tomahawk 6 | same, direct liquid cooling | ❌ | ❌ | ❌ | GA 2H26 | ⚠️ |

Notes:
- Z9432F-ON is in the NetStack catalog with `verified: false`: it has no spec sheet here (only the SONiC platform matrix lists it), so it is not ✅. The app raises the `HPC_UNVERIFIED_CATALOG` advisory when it is selected.
- Z9864F-ON: Dell's spec sheet says OSFP112. The SONiC 4.4 matrix says QSFP112-DD. Use the spec sheet.
- Z9864F-ON claim: up to 8K GPUs in a 2-tier 400G fabric. This matches k=128 at 400G: 128²/2 = 8,192.
- Z9964: do not put it in a quote until Dell publishes a spec sheet with the cage type and power.

## 4. NVIDIA NICs (adapters)

| Card | Ports / cage | IB mode | Ethernet mode | Host | ✔ |
|---|---|---|---|---|---|
| ConnectX-7 MCX75310 | 1× OSFP | NDR 400G (or NDR200) | 400GbE / 200GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-7 MCX715105 | 1× QSFP112 | NDR 400G | 400GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-7 MCX755106 | 2× QSFP112 | NDR200 200G | 2×200GbE | PCIe 5.0 x16 | ✅ |
| ConnectX-8 C8180 | 1× OSFP (single-cage) | **XDR 800G** (default) | **2×400GbE** | PCIe 6.0 x16 (up to 48 lanes) | ✅ |
| ConnectX-8 2P QSFP112 | 2× QSFP112 | — | 2×400GbE | — | ⚠️ SKU not found |
| BlueField-3 (B3240…) | DPU | — | up to 400G | — | ⚠️ frontend use |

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
