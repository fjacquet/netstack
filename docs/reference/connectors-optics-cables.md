# Reference — Connectors, Optics and Cables (100G / 200G / 400G / 800G / 1.6T)

**Purpose:** help choose the cage, optic, cable and fiber connector for a link, and know its capacity. Presales reference first; the app's catalog uses the same figures.
**Updated:** 2026-11-29
**Verification:**
- ✅ means the figure comes from an official vendor document.
- ⚠️ means it comes from an OEM or reseller page, or vendors disagree.
- *(std)* means it is standard industry knowledge, not re-sourced here.

Switches and NICs are covered in the companion reference: `hpc-ai-hardware-catalog.md`. The cage form factor per model is in `hpc-cage-forms.md`. For 25G/100G Ethernet and Fibre Channel (SR, LR, LWL, ELWL, OM grades, LC vs MPO), see section 4 of `ethernet-hardware-catalog.md` and `fc-hardware-catalog.md`.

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

## 2b. Reach by lane speed (NVIDIA LinkX parts list, all ✅ unless noted)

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
- [NVIDIA 400G/200G/100G cables and transceivers parts list](https://docs.nvidia.com/400g-and-200g-50g-pam4-and-100g-25g-nrz-cables-and-transceivers-parts-list.pdf)
- [NVIDIA MMS4A00 1.6T 2xDR4 OSFP datasheet](https://docs.nvidia.com/networking/display/nvidia-mms4a00-1600gbps-2xdr4-twin-port-osfp-2xmpo-1310nm-single-mode-transceiver-up-to-500m.pdf)
