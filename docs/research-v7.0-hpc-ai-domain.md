# Research — HPC & AI Cluster Networking (Dell + NVIDIA)

**Project:** NetStack v7.0 candidate — HPC (InfiniBand + Ethernet) then AI cluster sizing
**Purpose:** Presales quoting — "how many switches, optics and cables to order" for HPC/AI clusters
**Vendor scope:** Dell (PowerSwitch, Enterprise SONiC) + NVIDIA (Quantum InfiniBand, Spectrum-X Ethernet, LinkX, ConnectX)
**Researched:** 2026-11-28
**Confidence:** MEDIUM — many figures come from OEM/reseller pages; items marked *(verify)* must be checked against the vendor datasheet before they enter the catalog.

---

## 1. Why this is a different world from the current NetStack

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

## 2. Speed generations

| Generation | InfiniBand | Ethernet | Lane SerDes | Cage |
|---|---|---|---|---|
| HDR | 200G | 200GbE | 50G PAM4 | QSFP56 |
| NDR | 400G | 400GbE | 100G PAM4 | OSFP (twin-port 2×400G on switch) |
| XDR | 800G | 800GbE | 200G PAM4 | OSFP224 (twin-port 2×800G = "1.6T" cage) |
| — | (none public at 1.6T per port) | **1.6TbE** (IEEE 802.3dj, 2026) | 200G | OSFP224 / CPO |

- 1.6T Ethernet silicon exists: Broadcom **Tomahawk 6** and NVIDIA **Spectrum-6**, both 102.4 Tb/s (64×1.6T or 128×800G). Whether a box exposes native 1.6T front-panel ports depends on the OEM.
- On InfiniBand, "1.6T" in marketing usually means a **twin-port XDR cage** (2×800G), not a 1.6T port.

## 3. Hardware catalog candidates

### 3.1 NVIDIA InfiniBand switches (Dell resells: Dell hosts the QM9700 datasheet)

| Model | Gen | Logical ports | Cages | U | Throughput | Power | Notes |
|---|---|---|---|---|---|---|---|
| QM9700 | NDR | 64×400G (or 128×200G split) | 32 OSFP | 1U | 51.2 Tb/s | 720 W typ (passive), 1660 W max (active) | Internal subnet manager |
| QM9790 | NDR | 64×400G | 32 OSFP | 1U | 51.2 Tb/s | same | Externally managed (UFM) |
| Q3200-RA | XDR | 72×800G (2 independent switches × 36) | 36 OSFP224 | 2U | — | *(verify)* | |
| Q3400-RA | XDR | 144×800G | 72 OSFP224 | 4U | 115.2 Tb/s | *(verify)* | Radix 144: 2-level fat tree > 10k endpoints |

### 3.2 NVIDIA Spectrum-X Ethernet switches

| Model | ASIC | Ports | U | Throughput | Notes |
|---|---|---|---|---|---|
| SN5600 / SN5610 | Spectrum-4 | 64×800G OSFP | 2U | 51.2 Tb/s | 160 MB buffer; power/airflow conflict across sources *(verify)* |
| SN6800-LD | Spectrum-6 ×4 | 512 ports, co-packaged optics | 5U | 409.6 Tb/s | Few public specs *(verify)* |

### 3.3 Dell PowerSwitch (Enterprise SONiC)

| Model | ASIC | Ports | U | Status | Notes |
|---|---|---|---|---|---|
| Z9432F-ON | — | 32×400G | 1U | In catalog today | Small HPC/RoCE fabrics |
| Z9864F-ON | Tomahawk 5, 51.2 Tb/s | 64×800G (OSFP112 vs QSFP112-DD — Dell docs disagree) | 2U | Shipping | Breakout 100/200/400G; <700 ns; adaptive routing; Dell claims 8K GPUs in a 2-tier 400G fabric |
| Z9964F-ON / Z9964FL-ON | Tomahawk 6, 102.4 Tb/s | *(verify — not published)* | *(verify)* | Announced SC25, GA 2H26 | FL = direct liquid cooling |

### 3.4 NICs (drive the leaf port count)

| NIC | Speed | Mode notes | Typical use |
|---|---|---|---|
| ConnectX-7 | 400G (NDR / 400GbE) | | HGX H100/H200/B200 backend *(B200 count verify)* |
| ConnectX-8 SuperNIC | 800G | 1×800G IB (XDR) **or** 2×400GbE Ethernet; also 4×200G | HGX B300: 8 per node, 1:1 GPU; GB300 NVL72: 4 per tray |
| BlueField-3 | up to 400G | DPU | Frontend / north-south, 1–2 per node |

An HGX B300 node carries about 6.4 Tb/s of scale-out bandwidth (8×800G).

## 4. Topologies and sizing formulas

### 4.1 Fat tree (Clos) — HPC default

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

### 4.2 Rail-optimized (AI backend)

- NIC *n* of every node in an SU lands on leaf *n* (rail *n*). Leafs per SU = NICs per node × (leafs per rail).
- DGX H100 SuperPOD: SU = 32 nodes (256 GPUs), 8 leafs per SU (one per rail), 4 spines per SU in a 256-GPU case study *(vendor blog)*.
- DGX A100 SuperPOD: SU = 20 nodes over 6 racks, 8 leafs per SU.
- GB200 SuperPOD: spine-leaf groups (SLG), up to 16 SUs, 8 leafs + 6 spines per SLG.
- GB300 NVL72 (Spectrum-X): rail-optimized, non-blocking, **dual plane**; SU = 18 trays (72 GPUs); examples at 4 SU (288 GPUs) and 8 SU (576 GPUs).

### 4.3 Other topologies (probably out of scope)

- **Dragonfly / Dragonfly+**: large HPC (TOP500 class); mostly HPE Slingshot, outside Dell+NVIDIA scope.
- **NVLink scale-up** (NVL72): 9 NVLink switch trays inside the rack, copper spine — part of the rack SKU, not a NetStack line item.

## 5. The four networks of a cluster

| Network | Purpose | Typical design | Sizing hints found |
|---|---|---|---|
| Compute / backend | GPU-GPU or MPI east-west | IB or Spectrum-X / Z9864F, non-blocking, rail-optimized | 1 port per NIC |
| Storage | Parallel file system / object | Ethernet or IB, often separate fabric | NVL72 ref: 2×SN5600 per rack for CPU+storage, each node 2×400G to 2 switches |
| Frontend / in-band mgmt | User access, scheduler, provisioning | Dell: converged EVPN-VXLAN 25–400GbE | BlueField-3 or 2 ports per node |
| OOB | BMC, switch mgmt | 1G, physically isolated | NVL72 ref: 3×1G per tray (54 per 18-tray rack) |

Existing NetStack Ethernet leaf-spine + OOB engines can very likely size the **frontend** and **OOB** networks as-is. That is reuse, not new work.

## 6. Cabling and optics (largest BOM risk)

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

## 7. InfiniBand-specific line items

- **Subnet manager:** the internal SM on QM9700 is quoted (reseller) at up to ~2,000 nodes *(verify)*. Beyond that, or for HA, add **UFM** (Enterprise / SDN / Cyber-AI appliances: physical 1U/2U boxes, BOM lines with their own cabling).
- **SHARP** (in-network reduction) is a licence/feature choice, not hardware.
- Managed (QM9700) vs externally managed (QM9790) models: a quote choice tied to UFM.

## 8. Power and cooling

- GB300 NVL72 rack: up to 142 kW (8×33 kW power shelves); ~85% liquid cooled.
- Network switches: QM9700 720 W typ / 1,660 W max with active cables; Z9964FL-ON is a liquid-cooled variant. The existing v6.0 power budget can extend to these, with an air/liquid flag.

## 9. Standards and trends to watch

- **Ultra Ethernet (UEC) 1.0**, June 2025 (1.0.1 since): new transport (UET, ~75% from HPE Slingshot), packet spraying. 800G UEC validation is underway (Broadcom/Keysight, March 2026). Not a BOM change yet.
- **IEEE 802.3dj** (1.6TbE) expected to complete in 2026.
- **Co-packaged optics** (Spectrum-6, Spectrum-X Photonics): removes pluggable optics from the BOM. The catalog model must allow "optics integrated".

## 10. Fit with NetStack (input for the design)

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

## 11. Presales pitfalls

1. Counting cages instead of logical ports, or the reverse. Twin-port doubles or halves the switch count.
2. Forgetting that ConnectX-8 in Ethernet mode is **2×400G**: the leaf port count doubles versus IB XDR 1×800G.
3. Quoting passive DAC at 800G beyond 2 m (link failures) or MMF on XDR.
4. Applying the 3:1 Ethernet oversubscription habit to an AI backend. Default must be 1:1.
5. Omitting storage / frontend / OOB networks. The backend fabric is only part of the quote.
6. Omitting UFM / subnet manager on large IB fabrics.
7. Quoting a switch not yet GA (Z9964F-ON: 2H26).
8. Catalog rot: generations change every ~18 months, so keep specs in JSON override, not code only.

## 12. Open gaps (to close before catalog / engine work)

> Datasheet pass done 2026-11-28: see `docs/reference/hpc-ai-hardware-catalog.md` and `docs/reference/connectors-optics-cables.md`. Closed: Q3200/Q3400 power, SN5600/SN5610 power, Z9864F-ON cage (OSFP112) and power, QM97xx internal SM 2,000 nodes, XDR copper (active only, 2.5–3 m). Still open: items below marked in the reference docs with ⚠️/❌.

- Z9964F-ON port configuration, power, and SONiC feature set.
- Q3200/Q3400 power; SN5600 power/airflow (sources conflict).
- Official XDR DAC/ACC/AOC reach and MMF support (NVIDIA LinkX datasheets).
- Internal SM node limit; UFM sizing rule.
- HGX B200 backend NIC count; GB300 NVL72 ports per ConnectX-8 (single vs dual-port reading gives 72 vs 144 ports/rack).
- ~~Typical HPC CPU-node HCA count~~ — confirmed by user 2026-11-28: HPC CPU node = 1 HCA; AI GPU node = 8 backend NICs + separate frontend NICs.
- Dell order codes for resold NVIDIA switches and LinkX parts.

## Sources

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

## 13. v7.1 speed range research (2026-11-29)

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

