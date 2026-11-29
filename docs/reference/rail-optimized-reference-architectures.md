# Reference — Rail-Optimized NVIDIA Reference Architectures (SU sizing tables)

Legend: ✅ official NVIDIA/vendor doc, ⚠️ secondary (blog/third party or derived arithmetic), ❌ not found.
All figures were read on 2026-11-29. Numbers marked "derived" are my arithmetic, not stated by NVIDIA.

## 1. Summary table

| RA | Fabric | Nodes/SU | GPUs/SU | Backend NIC/node (rails) | Leaf/SU | Spine | Max SU before extra tier | Planes |
|---|---|---|---|---|---|---|---|---|
| DGX H100 SuperPOD | IB NDR, QM9700 (switch model from Table 7 of B200 doc; H100 page does not name it, see sec 2) | 32 (SU1 = 31, one node removed for UFM) ✅ | 256 (248 in SU1) ✅ | 8x 400G NDR, 8 rails ✅ | 8 ✅ | 4 (1 SU), 8 (2), 16 (3), 16 (4) ✅ | 4 SU in RA; "up to and beyond 64 SU" with a core tier, no counts ⚠️ | single ✅ |
| DGX B200 SuperPOD | IB NDR, QM9700 ✅ | 32 (SU1 = 31) ✅ | 256 (248 in SU1) ✅ | 8 rails (derived from H100 sibling; not stated on B200 page) ⚠️ | 8 ✅ | same as H100 table ✅ | 4 SU in table; RA says up to 64 SU ⚠️ | single |
| DGX GB200 SuperPOD | IB, model not named on page ✅ | 8 racks x 18 trays = 144 trays ✅ (derived) | 576 | 4 rails per rack-group (see GB300 sibling), not stated on page | 32 per SU (4 SLGs x 8) ✅ | 24 per SU (4 SLG x 6) ✅ | 16 SU via 6 core groups; core = 3/6/12/24 per group for 2/4/8/16 SU ✅ | single |
| DGX B300 SuperPOD (XDR) | IB XDR Q3400-RA ✅ | 72 nodes (derived: 576/8) ⚠️ | 576 | not stated (8 ports/node derived) ⚠️ | 8 (derived: 64 leaf/8 SU) ⚠️ | 36 spine for 8 SU, 0 core ✅ | not stated | single |
| DGX GB300 SuperPOD (XDR) | IB XDR Q3400-RD, 144-port ✅ | 8 racks = 144 trays ✅ | 576 | 4x ConnectX-8 per tray, 4 rails x 2 leaf ✅ | 8 ✅ | 8/18/36/72 for 2/4/8/16 SU ✅ | 16 SU, 2-layer, no core ✅ | single |
| NVIDIA Ent. RA HGX (Spectrum-X, B300) | Eth SN5600 ✅ | 4 nodes ✅ | 32 | 8x CX-8 800G split 2x400G, 8 rails ✅ | 1 leaf per rail pair per plane (4/plane at 32 nodes) ✅ | see sec 5 table ✅ | 32 SU/128 nodes tabulated | dual ✅ (single permitted) |
| NVIDIA Ent. RA NVL72 (GB300, Spectrum-X) | Eth SN5600 ✅ | 18 trays (1 rack) ✅ | 72 | 4x CX-8 per tray, 4 rails x 2 planes ✅ | see sec 6 table ✅ | see sec 6 table ✅ | 8 SU fully tested ✅ | dual ✅ |

## 2. DGX H100 SuperPOD (IB NDR) and DGX B200 SuperPOD

Sources:
- ✅ https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-h100/latest/network-fabrics.html
- ✅ https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-b200/latest/network-fabrics.html
- ✅ https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-b200/latest/components.html
- ✅ https://docs.nvidia.com/nvidia-dgx-superpod-data-center-design-dgx-h100.pdf (32 DGX per SU, up to 4 SU, 50 m multimode max, 30 m recommended, DGX-to-leaf)
- ✅ https://docs.nvidia.com/https:/docs.nvidia.com/dgx-superpod-reference-architecture-dgx-h100.pdf (QM9700 NDR, rail-optimized full fat-tree, 8x NDR400 per system, "up to and beyond 64 SU with 2000+ nodes")
- ⚠️ https://www.vitextech.com/blogs/case-studies/h100-superpod-optics-a-256-gpu-fabric-case-study (8 leaf + 4 spine QM9700 per 256-GPU SU)

Table 4 (identical on both pages, ✅):

| SUs | Nodes | GPUs | Leaf | Spine | Compute+UFM cables | Spine-leaf cables |
|---|---|---|---|---|---|---|
| 1 | 31 | 248 | 8 | 4 | 252 | 256 |
| 2 | 63 | 504 | 16 | 8 | 508 | 512 |
| 3 | 95 | 760 | 24 | 16 | 764 | 768 |
| 4 | 127 | 1016 | 32 | 16 | 1020 | 1024 |

- Footnote: 32-node SU design, one DGX removed for UFM connectivity. Each 32-node group is rail-aligned; intra-SU same-rail traffic is one hop; inter-node/inter-rail traffic crosses the spine.
- Derived (consistent with 1:1): leaf 64 ports = 32 down (one per node, per rail) + 32 up; 8 leaf x 32 up = 256 spine-leaf cables for 1 SU matches the table. Ports down/up per leaf are NOT stated on the pages ❌ (derived only).
- B200 Table 7 totals for 127 nodes (✅ components page): 48 compute QM9700 (not 32 leaf + 16 spine = 48, so 48 matches the leaf+spine total), 16 storage QM9700, 4 SN5600 + 2 SN2201 in-band, 17 SN2201 OOB, 4 UFM appliances, 7 mgmt servers. Per-SU split not given. Note the 48 = 32 leaf + 16 spine reconciles with Table 4.
- Storage: separate IB fabric, MQM9700-NS2F (H100), IB or Ethernet (SN5600) for B200; 1:1 storage side, about 4:3 on DGX side ✅. In-band: SN4600C (H100), SN5600+SN2201 (B200). OOB: SN2201.
- Oversubscription compute: not stated ❌ ("non-blocking full fat-tree" in the RA PDF implies 1:1).
- Cable medium/reach: DGX to leaf multimode optical, 50 m max, 30 m recommended (✅, DC design guide). Leaf placement (network rack per SU / end of row): ❌ not extracted.
- Backend NIC count: 8x NDR400 per H100 system ✅; B200 count not stated on pages.
- Scaling: SU 1, 2, 3, 4 tabulated; beyond 4 SU contact NVIDIA, up to 64 SU stated, no core counts ❌.

Conflict: one search-result copy of the B200 RA says 32-node SUs (64 nodes = 2 SU, 128 = 4 SU, 32 leaf/16 spine) while the official page says 31/63/95/127. Use the official page (31-node SU1 for UFM).

## 3. DGX GB200 SuperPOD

Source ✅ https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest/network-fabrics.html

- SU = 8 DGX GB200 racks (576 GPUs); rack = 18 compute trays x 4 GPUs (page text is inconsistent about GPUs per tray).
- Compute IB fabric: per SU 4 spine-leaf groups (SLG), each 8 leaf (one per compute rack) + 6 spine, so 32 leaf + 24 spine per SU; fully non-blocking fat tree; connected to 6 core groups. Switch model not named on the page ❌.

| GPUs | SUs | Core per group | Total core | Leaf per SU / total | Spine per SU / total |
|---|---|---|---|---|---|
| 1,152 | 2 | 3 | 18 | 32 / 64 | 24 / 48 |
| 2,304 | 4 | 6 | 36 | 32 / 128 | 24 / 96 |
| 4,608 | 8 | 12 | 72 | 32 / 256 | 24 / 192 |
| 9,216 | 16 | 24 | 144 | 32 / 512 | 24 / 384 |

- Ethernet storage + in-band: SN5600 pair per SU aggregation, separate SN5600 pair for storage appliances/control nodes, SN2201 pair for RJ45 legacy; DGX 4x200GbE on BlueField-3 (two for storage); super-spine for up to 16 SU; DGX side blocking 5:3; 16x800G non-blocking to storage per SU. OOB: SN2201 rolled into each SU's spine layer as VXLAN. Table 4 (spine/super-spine counts) was garbled in my extraction ❌.
- Ports down/up per leaf, cable medium and reach: ❌ not stated.

## 4. DGX B300 SuperPOD (XDR) and DGX GB300 SuperPOD

DGX B300:
- ✅ https://docs.nvidia.com/dgx-superpod/reference-architecture/scalable-infrastructure-b300-xdr/latest/network-fabrics.html and /components.html
- SU = 72 nodes, "each group of 72 nodes is rail-aligned" (✅ text); full RA = 576 nodes / 8 SU (derived 72 per SU from text, not an explicit table).
- Compute (8 SU, 576 nodes): Q3400-RA 64 leaf + 36 spine, no core ✅. Per-SU: 8 leaf (derived). Table by SU count: ❌ not provided.
- Ethernet storage fabric option (SN5610): 16 DGX-side leafs, 4 storage-side leafs, 12 spines. IB storage option (NDR): 16 + 8 leafs, 8 spines, 2 UFM. In-band (SN5610): 6 leafs + 2 spines. OOB SN2201: 69 switches ✅.
- ⚠️ NADDOD (secondary): 8 leaf + 4 spine per SU, 576x800G leaf-spine links; same 36 spine total as NVIDIA at 8 SU (not the 4 x 8 = 32 naive scaling). Treat the 8/4 per-SU figure as secondary.

DGX GB300:
- ✅ https://docs.nvidia.com/pdf/dgx-spod-gb300-ra.pdf (read locally)
- SU = 8 racks (8 DGX GB300 NVL72, 576 GPUs); 4x ConnectX-8 per tray, 4 rails, 2 leaf per rail = 8 leaf per SU; Q3400-RD (144-port) two-layer fabric, up to 16 SU (9,216 GPUs), no core.

| GPUs | SUs | IB leaf per SU | IB leaf total | IB spine total |
|---|---|---|---|---|
| 1152 | 2 | 8 | 16 | 8 |
| 2304 | 4 | 8 | 32 | 18 |
| 4608 | 8 | 8 | 64 | 36 |
| 9216 | 16 | 8 | 128 | 72 |

- Ethernet (storage + in-band, SN5600/SN5600D): 4 leaf per SU; compute leaf 24 uplinks at 400G (1:3 blocking); storage leaves 72 non-blocking 400G links; mgmt leaves 24x400G; up to 24 spines for 16 SU.

| GPUs | SUs | Spines | Compute leafs | Storage leafs | Max storage BW | Mgmt leafs + OOB spines |
|---|---|---|---|---|---|---|
| 1152 | 2 | 4 | 8 | 2 | 64x400GbE | 2+2 |
| 2304 | 4 | 8 | 16 | 2 | 128x400GbE | 2+2 |
| 4608 | 8 | 12 | 32 | 4 | 256x400GbE | 2+2 |
| 9216 | 16 | 24 | 64 | 8 | 1024x400GbE | 2+2 |

- OOB: SN2201 (48x1G). Cable medium/reach and leaf-down port count: ❌ not stated.
- Conflict: ⚠️ AIC Light blog says 72 spines is the 16-SU figure, which matches NVIDIA Table 3 (72); the same blog line quoted "24 spine" refers only to the Ethernet fabric. No real conflict once split by fabric. Also the GB300 doc's own text mentions "NDR" in a bullet while the fabric is XDR Q3400-RD (document wording inconsistency).
- Note: NVIDIA GB200 (sec 3) uses 32 leaf/24 spine per SU with core groups, GB300 uses 8 leaf per SU thanks to 144-port radix; these are different designs.

## 5. Enterprise RA, HGX (Spectrum-X Ethernet)

Sources:
- ✅ https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/network-logical-architecture.html (B300 variant, SU tables)
- ✅ https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/networking-physical-topologies.html
- ✅ https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory-h100-h200-b200/latest/network-logical-architecture.html (H100/H200/B200 variant; I did not extract its tables, so gap)
- ⚠️ Cisco N9000 ERA data sheet (up to 128 HGX nodes / 1024 H200 GPUs, 32 four-node SUs)

Design (B300, 2-8-9-800):
- SU = 4 HGX B300 nodes = 32 GPUs. 8x ConnectX-8 SuperNIC single-port 800G per node, each broken out 2x400G (per SU: 32 SuperNICs, 64x400G, 25.6 Tb/s). 1x BlueField-3 B3240 per node for N/S.
- 8 rails, each leaf serves a rail pair (1+5, 2+6, 3+7, 4+8); dual plane recommended (each GPU 1x400G per plane); single plane alternative (OSFP allows migration).
- Switch SN5600 (table says 128x400G; text says "64-port", i.e. 64x800G; ✅ conflict inside the doc). Full non-blocking, 1:1 implied (no explicit ratio).

| Nodes | GPUs | SUs | Leaf | Spine | Uplinks/leaf @400G | Node-leaf xcvrs | Switch-switch xcvrs | Node-leaf cables | Switch-switch cables |
|---|---|---|---|---|---|---|---|---|---|
| 32 | 256 | 8 | 8 | 4 | 32 | 256 | 512 | 512 | 512 |
| 64 | 512 | 16 | 16 | 8 | 16 | 512 | 1024 | 1024 | 1024 |
| 128 | 1024 | 32 | 32 | 16 | 8 | 1024 | 2048 | 2048 | 2048 |

(Counts are for both planes; per plane 4/8/16 leaf.) Note "uplinks per leaf" falls as leaf count rises: the leaf radix is shared between more spines/planes; downlinks per leaf not stated.

- Converged N/S (SN5600, storage + in-band + customer): 32 nodes 2 leaf/no spine; 64 nodes 4 leaf/2 spine; 128 nodes 8 leaf/4 spine ✅. Separate from compute. OOB: SN2201, 4 / 8 / 32 switches for 32/64/128 nodes (one per 2 SU at 32 nodes, one per SU after) ✅.
- Text says each fabric scales to 1,024 x 400G interfaces per plane (single-tier leaf-spine limit).
- Cable medium/reach, leaf placement: ❌ not stated (OSFP dual-port optics recommended at ConnectX-8 for breakout).

## 6. Enterprise RA, NVL72 AI Factory (GB300, Spectrum-X, dual plane 2-4-5-800)

Source ✅ https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory-with-gb300-nvl72-dual-plane-networking-architecture.pdf (2026 March; Tables 6-7 were images, read from rendered pages 24-25)

- SU = 1 NVL72 rack = 18 compute trays = 72 GPUs. Per tray: 4x ConnectX-8 SuperNIC (800G, run as 2x400G), 1x BlueField-3 B3240, 3x1G mgmt. Fully tested up to 8 SU; larger on request.
- 2 planes x 4 rails (each leaf wired to the same GPU position across trays). SN5600, full non-blocking, 1:1.

Table 6 (compute E/W, dual plane):

| Nodes | GPUs | SUs | Leaf | Spine | Uplinks/leaf | Node-leaf xcvrs | Switch-switch xcvrs | Compute-leaf cables | Switch-switch cables |
|---|---|---|---|---|---|---|---|---|---|
| 36 | 144 | 2 | 8 | 4 | 18 | 144 | 288 | 288 | 288 |
| 72 | 288 | 4 | 16 | 8 | 9 | 288 | 576 | 576 | 576 |
| 144 | 576 | 8 | 32 | 12 | 6 | 576 | 1152 | 1152 | 1152 |

Table 7 (converged N/S):

| Nodes | SUs | Leaf | Spine | Node N-S ports | Storage | Mgmt uplinks | Customer | Support | ISL |
|---|---|---|---|---|---|---|---|---|---|
| 36 | 2 | 2 | N/A | 36 | 8 | 4 | 12 | 12 | 30 |
| 72 | 4 | 4 | 2 | 72 | 12 | 4 | 20 | 12 | 256 |
| 144 | 8 | 7 | 4 | 144 | 20 | 8 | 36 | 12 | 448 |

- Per SU: 144x400G compute uplinks and 36x400G CPU-traffic uplinks (4-SU design text). Leaf switches support up to 3 racks but are deliberately populated for 2 racks.
- OOB: 2 SN2201 per SU (in-rack, DC-powered) in addition to the per-SU SN2201 for management; four-rack design = 8 SN2201 each 2x100G to core ✅.
- Compute fabric merges with converged fabric at small design points ("collapsed spine-leaf"); larger points use super-spine/spine/leaf (counts not tabulated beyond 8 SU) ❌.
- Cable medium/reach and rack placement of leaves: ❌.

## 7. Dell AI Factory equivalents

- ⚠️/✅ Dell "Generative AI in the Enterprise" white paper (https://i.dell.com/AssetLink/o3k60u1stf6sm6852326ys7q518b7g4o.pdf): XE9680 rail-optimized pods of 4 servers with Z9664F-ON; text ambiguous on spine vs leaf (not verified in detail).
- ✅ Dell solution brief "NVIDIA 2-8-9-400 configuration ERA endorsed for the Dell AI Factory with NVIDIA" (https://www.delltechnologies.com/assetlink/doc/en-us/nvidia-2-8-9-400-configuration-era-endorsed-for-the-dell-ai-factory-with-nvidia-brief-en-dl110yu7-original.pdf): non-blocking rail-optimized spine-leaf for XE9680; counts not extracted ❌.
- Dell AI Factory with NVIDIA design guide (H04724, July 2026) adds XE9780 with HGX B300 (2-16 XE9780); fabric tables not extracted ❌.
- Dell-endorsed designs follow the NVIDIA Enterprise RA, so sec 5 SU tables apply.

## Presets in NetStack

Presets (`src/domain/catalog/hpc-rail-presets.ts`, ADR-0030) fill the compute fabric; all force blocking ratio 1 and optics node-leaf cabling.

| Preset | Fabric | NIC x per node @ speed | Leaf = spine | Planes | `rail` |
|---|---|---|---|---|---|
| `dgx-h100` | InfiniBand | CX7-OSFP x 8 @ 400G | QM9700 | 1 | `{ suNodes: 32 }` |
| `dgx-gb300` | InfiniBand | CX8-C8180 x 4 @ 800G | Q3400-RD (unverified, geometry as RA) | 1 | `{ suNodes: 144 }` |
| `nvl72-gb300-spx` | Ethernet | CX8-C8180 x 4 @ 400G | SN5600 | 2 | `{ suNodes: 18, susPerRailLeaf: 2 }` |

Rule results against the RAs (leafs/spines):

| RA | SUs | Rule | RA | Result |
|---|---|---|---|---|
| DGX H100/B200 | 1 / 2 / 3 / 4 | 8/4, 16/8, 24/16, 32/16 | same | match |
| DGX GB300 | 2 / 4 / 8 / 16 | 16/8, 32/18, 64/36, 128/72 | same | match |
| NVL72 GB300 | 2 / 4 / 8 | leafs 8, 16, 32 | same | match |
| NVL72 GB300 | 2 / 4 / 8 | spines 4, 6, 12 | 4, 8, 12 | rule gives 4/6/12 (uplinks follow the 36 used downlinks, ADR-0030 amendment 2026-11-29); gap only at 4 SU (RA 8) |

## 8. Open gaps and conflicts

- Leaf ports down/up are not tabulated on any DGX page (derived values only); the Enterprise RA gives uplinks/leaf only.
- Leaf placement (network rack per SU / end of row) and node-to-leaf cable medium/reach: only the H100 data center guide gives multimode 50 m max/30 m recommended; others ❌.
- Planes: DGX = single plane; Enterprise RA = dual (HGX also allows single).
- Conflicts: (1) 32 vs 31 nodes per SU in DGX H100/B200 (UFM takes one slot in SU1); (2) SN5600 "128x400G" vs "64-port" in the HGX ERA; (3) GB200 page says 8 DGX GB200 systems for SU but means 8 racks; (4) NADDOD 8 leaf/4 spine per B300 SU vs NVIDIA only giving 8 SU totals (64 leaf/36 spine).
- Not extracted: DGX B200 NIC count, HGX H100/H200/B200 Enterprise RA tables, GB200 Ethernet Table 4, Dell XE9780 tables.

## 9. Three-tier (core) designs — GB200 and H100 beyond 4 SU (research 2026-11-29)


Legend: OK official / SEC secondary / NF not found / DER derived arithmetic (mine).

### 1. DGX GB200 SuperPOD compute IB fabric
Primary: https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest/network-fabrics.html

| Item | Value | Status |
|---|---|---|
| SU | 8 DGX GB200 racks (NVL72) = 576 GPUs; Fig 9 "Compute fabric for full 576 GPUs" | OK (network-fabrics) |
| Max SUs | "up to and including 16 SUs" (9216 GPUs) | OK |
| Design name | "spine-leaf-group (SLG) based scalable design" | OK |
| SLG per SU | 4, "to match the number of IB rails (= GPUs per compute tray)" -> 4 rails, 1 SLG per rail | OK |
| SLG content | 8 leafs ("one for each compute rack") + 6 spines | OK |
| Leaf per SU / spine per SU | 32 / 24 (= 4 SLG x 8, 4 SLG x 6) | OK (Table 3), DER consistent |
| Core | "each SU attached to 6 core groups" (fixed 6 groups at all sizes) | OK |
| Switch model (leaf/spine/core) | QM9700 NDR | PARTIAL: components page (…gb200/latest/dgx-superpod-components.html) Table 1 says "NVIDIA Quantum QM9700"; the text echoes H100 RA wording, so treat as probable, verify in the GB200 PDF. Not stated on network-fabrics page. SEC: SemiAnalysis https://newsletter.semianalysis.com/p/gb200-hardware-architecture-and-component (QM9700, 4 rails, 18 downlinks) |
| Link speed | NDR 400G | same caveat as above |
| NICs per tray | 4 x ConnectX-7 (NDR400), 2 x BlueField-3 (2x200G, storage/in-band) | same caveat; 4 NICs = 4 rails OK-consistent with SLG text |
| Leaf ports down/up | not published | NF. DER: 18 trays per rack -> 18 down; 64-18=46 ports; non-blocking => 18 up |
| Uplinks leaf->each spine | not published | NF. DER: 18 up / 6 spines = 3 per spine |
| Spine ports down/up | not published | NF. DER: 8 leafs x 3 = 24 down, 24 up (48 of 64 ports used) |
| Spine->core wiring | not published ("page doesn't describe") | NF. DER: spine k (1..6) of every SLG -> core group k; 24 uplinks each |
| Core per group | 3/6/12/24 for 2/4/8/16 SU; total 18/36/72/144 | OK confirmed (Table 3) |

Table 3 (OK): SU 2/4/8/16 -> GPUs 1152/2304/4608/9216; leaf total 64/128/256/512; spine total 48/96/192/384; core/group 3/6/12/24; core total 18/36/72/144; 6 groups.
Cable counts not published for GB200 (NF); DER below.

### 2. H100 / B200 beyond 4 SU
- H100 RA PDF (OK): https://docs.nvidia.com/dgx-superpod-reference-architecture-dgx-h100.pdf (RA-11333-001 V11, Table 3, p.9): "up to and beyond 64 SU with 2000+ nodes".

| SU | Nodes | GPUs | Leaf | Spine | Core | Node-Leaf | Leaf-Spine | Spine-Core cables |
|---|---|---|---|---|---|---|---|---|
| 4 | 128 | 1024 | 32 | 16 | -- | 1024 | 1024 | 1024 |
| 8 | 256 | 2048 | 64 | 32 | -- | 2048 | 2048 | 2048 |
| 16 | 512 | 4096 | 128 | 128 | 64 | 4096 | 4096 | 4096 |
| 32 | 1024 | 8192 | 256 | 256 | 128 | 8192 | 8192 | 8192 |
| 64 | 2048 | 16384 | 512 | 512 | 256 | 16384 | 16384 | 16384 |

  Note: the PDF says "Contact NVIDIA for 4 SU or more". Leaf = 8/SU, 8 rails. Leaf-spine cables = spine-core cables = node-leaf cables (1:1 each tier).
- B200 RA (OK): https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-b200/latest/network-fabrics.html covers only 1-4 SU (leaf 8/16/24/32, spine 4/8/16/16), NO core, no 64 SU text. B200 core variant: NF.
- Other pages: B300 / B300-XDR RAs exist (docs.nvidia.com/dgx-superpod/reference-architecture/scalable-infrastructure-b300/...) - not read.
- NVL72 AI Factory RA (enterprise RA, SN5600 400G Ethernet super-spine/spine/leaf; not the SuperPOD IB design): https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/network-logical-architecture.html - only seen in search snippet, tables not read.
- Dell: no Dell InfiniBand 3-tier GB200 design found (NF). Only Dell storage RD (Ethernet SN5600/5610): https://www.dell.com/en-us/infohub/articles/high-performance-storage-reference-design-for-nvidia-cloud-partner-with-gb200-and-gb300-nvl72-systems
- SEC claim, unverified: 9216-GPU cluster = 144+512+384 = 1040 QM9700 (aicplight blog; arithmetic matches NVIDIA Table 3 sums, DER).

### 3. General rule (radix R = 64 for QM9700), checked against tables
1. Leaf: down = endpoints per rack-rail (GB200: 18; H100: 32 nodes per rail), up = down (1:1).
2. Spine: half down, half up. Spine down ports = leaf uplinks of the SLG; GB200 24 down/24 up (not full R/2=32; H100 32/32).
3. Core: all ports down. Core per pod-count = (total spine uplinks) / R, i.e. core = ceil(spines x spineUp / R).
   - GB200: spines x 24 / 64 = 1.5 x SU x ... check: 16 SU: 384x24/64 = 144 OK; 8: 192x24/64=72 OK; 4: 96x24/64=36 OK; 2: 48x24/64=18 OK. Per group = total/6 = 1.5 x SU (3/6/12/24 OK).
   - H100: 16 SU: 128 spines x 32 up/64 = 64 OK; 32: 128 OK; 64: 256 OK.
   - Fully-populated groups: GB200 each core group has 64*... = SU x 4 spines x 24 /64 = 1.5 SU ports-fit exact for every SU count that is even.
4. Core groups (GB200) = spines per SLG = 6 = leaf uplinks per SLG / (uplinks per spine pair)... i.e. one core group per spine position within an SLG; independent of SU count. Rule hypothesis: core groups = spines per SLG; each spine uses all its up ports on one group. Consistent with table, wiring itself not published.
5. SU<=2 (H100: <=8 SU, no core): leaf-spine only; H100 core appears from 16 SU. GB200 table starts at 2 SU with core already.

### Conflicts / gaps
- GB200 model/speed/NIC count come from a page whose wording resembles H100's; confirm in GB200 PDF.
- Leaf/spine port splits, per-spine link multiplicity, spine->core mapping: not published for GB200 (derived only).
- B200 has no published core table; H100 table is the only 64 SU source (only 8 rails, 1 SLG-less layout).
- Spine uplinks 24 of 64 leaves 16 ports/spine free (48 used): derived, may differ in practice.

## 10. Dragonfly+ (research 2026-11-29)

Legend: ✅ confirmed by a primary source, ⚠️ single or secondary source.

| System | Figure | Status | Source |
|---|---|---|---|
| CINECA Leonardo | 18 leafs + 18 spines per group, 22 global links per spine, 23 groups | ✅ | arXiv 2408.14090v2 |
| JUPITER (Booster) | 25 + 2 groups, more than 11,000 global links | ✅ | fz-juelich.de |
| JUPITER (Booster) | 15 leafs + 16 spines per group | ⚠️ | one paper |

Leonardo check against the model: 18 + 18 per group with QM8700 gives 396 global ports per group (22 per spine x 18), 23 groups, 18 links per group pair, 4554 global links (ADR-0032).

MLNXSM / OpenSM routing for Dragonfly+: the `dfp` and `dfp2` routing engines (InfiniBand only), which is why NetStack offers Dragonfly+ on InfiniBand compute fabrics only. ✅ NVIDIA MLNXSM release notes: v5.12 (SHIELD for `dfp2`), v5.14 (persistent AR groups for `dfp`), v5.15 — https://docs.nvidia.com/networking/display/mlnxsmrnv5150/changes+and+new+features
