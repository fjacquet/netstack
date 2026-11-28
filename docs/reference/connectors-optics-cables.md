# Reference — Connectors, Optics and Cables (400G / 800G / 1.6T)

**Purpose:** help choose the cage, optic, cable and fiber connector for a link, and know its capacity. Presales reference first; the app's catalog uses the same figures.
**Updated:** 2026-11-28
**Verification:**
- ✅ means the figure comes from an official vendor document.
- ⚠️ means it comes from an OEM or reseller page, or vendors disagree.
- *(std)* means it is standard industry knowledge, not re-sourced here.

Switches and NICs are covered in the companion reference: `hpc-ai-hardware-catalog.md`.

---

## 1. Capacity rule

**Capacity of a cage = number of electrical lanes × speed per lane.**

| Lane speed (SerDes) | Modulation | Generation |
|---|---|---|
| 25G | NRZ | 100G (QSFP28) |
| 50G | PAM4 | HDR / 200–400G |
| 100G | PAM4 | NDR / 400–800G |
| 200G | PAM4 | XDR / 800G–1.6T |

## 2. Cage / form factors

| Form factor | Lanes × speed | Capacity | Typical use | ✔ |
|---|---|---|---|---|
| SFP28 | 1×25G | 25G | Server frontend (existing NetStack) | *(std)* |
| QSFP28 | 4×25G | 100G | Existing leaf uplinks | *(std)* |
| QSFP56 | 4×50G | 200G | HDR | ⚠️ |
| QSFP-DD | 8×50G | 400G | Z9332F/Z9432F | *(std)* |
| QSFP112 | 4×100G | 400G | ConnectX-7/8 dual-port cards; fits a QSFP-DD cage in 4-lane mode | ⚠️ |
| QSFP-DD800 | 8×100G | 800G | | ⚠️ |
| OSFP (NDR) | 8×100G | 800G = **twin-port 2×400G** on switches; single-port 400G (4 lanes) on ConnectX-7 | QM9700, SN5600 | ✅ / ⚠️ lane count |
| OSFP112 | 8×100G | 800G | Dell term for Z9864F-ON ports | ✅ |
| OSFP224 | 8×200G | 1.6T = **twin-port 2×800G** on XDR switches; single-port 800G on ConnectX-8 | Q3400-RA, Z9964 (cage type not confirmed) | ✅ / ⚠️ |

Key points:
- **Cage ≠ port.** A twin-port OSFP cage on a switch is 2 logical ports, so 32 cages give 64 ports (QM9700). Always count logical ports for sizing and cages for optics.
- **"1.6T" on InfiniBand** usually means a twin-port XDR cage (2×800G), not a 1.6T link.
- **Heat sinks.** Switch-side optics are often finned-top (IHS). NIC-side optics are often flat-top (RHS). They are different SKUs for the same speed.

## 3. Optic types (pluggable transceivers)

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

## 4. Copper and active cables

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

## 5. Choosing a link, step by step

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

## 6. Sources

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
