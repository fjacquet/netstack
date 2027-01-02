# NetStack User Guide

## Overview

NetStack is a browser-based network sizing calculator that supports four infrastructure modes:

- **Ethernet** -- Dell PowerSwitch infrastructure under SONiC. Choose **Clos (Spine-Leaf)** topology for standard leaf-spine fabrics, or **Three-Tier (Core/Aggr/Access)** for hierarchical campus-style deployments.
- **Fibre Channel** -- Brocade / Broadcom dual-fabric SAN sizing with POD licensing
- **Converged** -- unified Ethernet + FC sizing from a single input form
- **HPC Cluster** -- InfiniBand or Ethernet fat-tree fabrics (NVIDIA, Dell) for HPC/AI clusters, sized in phases

Enter your server deployment parameters and instantly get a complete Bill of Materials with topology diagrams, rack elevation views, and export options. No backend -- the entire application runs in your web browser with no data sent to any server.

NetStack is also a **Progressive Web App (PWA)**. You can install it on your desktop or mobile device and use it fully offline.

## Getting Started

1. Open the application URL in any modern browser (Chrome, Firefox, Edge, Safari).
2. **Select a mode** using the mode selector buttons in the top bar: **Ethernet**, **Fibre Channel**, **Converged**, or **HPC Cluster**. The input form and BOM output adapt to the selected mode.
3. Click **Configure Inputs** in the navigation strip to open the accordion input form and enter your parameters.
4. Click **Results** in the navigation strip to view your Bill of Materials — it updates automatically as you change inputs.
5. Select your preferred language using the language switcher in the top-right corner (EN, FR, DE, IT).
6. Choose light or dark theme using the sun/moon icon (automatically detected from system preferences on first visit).
7. Your input settings are automatically saved in your browser and restored on the next visit.
8. Optionally, **install as a PWA** for offline use (see [PWA / Offline](#pwa--offline) below).

## Navigation

The navigation strip below the top bar provides access to all views:

| Link | Route | Description |
|------|-------|-------------|
| **Configure Inputs** | `/#/input` | Accordion input form — enter all sizing parameters here |
| **Results** | `/#/` | Bill of Materials output for the current mode |
| **Topology** | `/#/topology` | Auto-generated topology diagram |
| **Rack Elevation** | `/#/rack` | Physical rack layout view (all modes) |

The active view is highlighted with an underline. Browser back/forward buttons navigate between views.

## Mode Selector

The mode selector appears in the top bar next to the NetStack logo. It contains four buttons:

| Button | Mode | Description |
|--------|------|-------------|
| **Ethernet** | Ethernet | Dell PowerSwitch + OOB under SONiC. Select **Clos (Spine-Leaf)** or **Three-Tier** topology within this mode. |
| **Fibre Channel** | FC | Brocade dual-fabric SAN. Calculates per-fabric switches, ISL cables, FC optics, and POD licenses. |
| **Converged** | Converged | Combined Ethernet + FC from a single form. Produces a merged BOM. FC is optional -- set HBA ports to 0 to size Ethernet only. |
| **HPC Cluster** | HPC | Non-blocking fat-tree compute (and optional storage) fabric, plus an Ethernet frontend/OOB network, sized for a target node count and ordered in phases. See [HPC Cluster Mode](#hpc-cluster-mode). |

The active mode is highlighted. Switching modes preserves your inputs in each mode -- they are stored independently.

## Ethernet Mode

The **Sizing** tab contains the input form on the left and the Bill of Materials on the right. Results update automatically as you type -- there is no Submit button.

### Topology Selector

At the top of the Ethernet input form, choose your network topology:

| Topology | Description |
|----------|-------------|
| **Clos (Spine-Leaf)** | Standard leaf-spine fabric. Two leaf switches per rack (redundant pair), connected to all spine switches. |
| **Three-Tier (Core/Aggr/Access)** | Hierarchical three-tier topology. Access switches per rack connected to aggregation switches connected to core switches. Uses Dell Z-series switches for aggregation and core. |

The input form, BOM, topology diagram, rack elevation, and export all adapt to the selected topology.

### Clos (Spine-Leaf) Input Parameters

| Field | Description | Range / Options |
|-------|-------------|-----------------|
| **Racks** | Per-rack server count configuration. Each row represents one rack with its own server count. Add or remove racks as needed. | 1--200 racks; 0--500 servers per rack |
| **Frontend Ports per Server** | Number of data/leaf-facing uplink ports on each server | 0--8 (default 1) |
| **Backend Ports per Server** | Number of OOB management ports on each server | 0--8 (default 1) |
| **Active Uplinks per Leaf** | Number of uplink ports each leaf switch uses towards spines. All are cabled, spread evenly over the spines. | 1--8 (default 4) |
| **Connectivity Type** | Per-server uplink speed | 25G (SFP28) or 100G (QSFP28) |
| **Cable Type** | Physical cable medium for all links | DAC, AOC, or Fiber |
| **Leaf Switch Model** | The leaf (Top-of-Rack) switch model | S5248F-ON, S5224F-ON, S5212F-ON |
| **Spine Switch Model** | The spine switch model | S5232F-ON |
| **Border Leaf Model** | Optional border leaf switch for WAN/uplink connectivity | S5248F-ON, S5224F-ON, S5212F-ON, or None |
| **Border Leaf Count** | Number of border leaf switches (0 = no border leafs) | 0--4 |
| **Switch Positioning** | Vertical placement of switches in the rack. Affects cable length advisory. | ToR (Top of Rack), MoR (Middle of Rack), BoR (Bottom of Rack) |
| **Server U-Height** | Physical height of each server | 1U, 2U, 4U, or 8U |
| **Rack Size** | Total rack unit capacity | 24U, 42U, or 50U |
| **Spines already deployed** | Brownfield toggle — exclude spine switches from the order (cables still included); drawings show them as existing | Checkbox |

### Three-Tier Input Parameters

| Field | Description | Range / Options |
|-------|-------------|-----------------|
| **Racks** | Per-rack server count | 1--200 racks; 0--500 servers per rack |
| **Access Switch Model** | The access (Top-of-Rack) switch | S5248F-ON, S5224F-ON, S5212F-ON |
| **Active Uplinks per Access** | Uplinks from each access switch towards aggregation | 1--8 |
| **Aggregation Switch Model** | The aggregation layer switch | Z9264F-ON |
| **Active Uplinks per Aggregation** | Uplinks from each aggregation switch towards core | 1--8 |
| **Core Switch Model** | The core layer switch | Z9332F-ON, Z9432F-ON |
| **Core switches already deployed** | Brownfield toggle — exclude core switches from the BOM (cables still included) | Checkbox |
| **Switch Positioning**, **Server U-Height**, **Rack Size** | Same as Clos topology | — |

**OOB alert:** If per-rack server count exceeds 46, the OOB port saturation alert fires because the S3248T-ON has only 48 ports and 2 are reserved for the leaf switches.

### Reading the Bill of Materials

The BOM panel shows all calculated quantities based on your inputs.

#### Oversubscription Ratio

The oversubscription badge at the top of the BOM shows the ratio of server-facing bandwidth to uplink bandwidth:

| Color | Status | Ratio |
|-------|--------|-------|
| Green | Optimal | <= 3:1 |
| Amber | Acceptable | <= 6:1 |
| Red | Critical | > 6:1 |

#### Switches Table

Lists all switch models with their quantities and port utilization:

- **Model** -- Dell PowerSwitch model number
- **Role** -- Leaf (ToR/MoR/BoR), Spine, Border Leaf, or OOB
- **Qty** -- Number of units required
- **Utilization** -- Progress bar showing used vs available ports; turns amber at 80% and red at 100%

#### Cables Table

Lists cables grouped by type (DAC, AOC, or Fiber). For Fiber cable type, SFP28 and QSFP28 transceivers are listed as separate line items.

The BOM also lists a **cable length** per link type: the computed run plus 15% slack, rounded up to 1, 3, 5 or 10 m. Longer runs show their real length with "over 10 m: measure on site".

#### Alerts

Constraint violations appear below the cables table:

| Alert | Meaning | Action |
|-------|---------|--------|
| **OOB Port Saturation** | More than 48 devices need OOB management in a rack | Reduce servers per rack or add a second OOB switch |
| **Uplink Port Saturation** | Active uplinks plus the 2 VLT links exceed the switch's 100G ports | Reduce active uplinks or use a larger switch |
| **Spine Capacity Exceeded** | More leaf and border leaf switches than spine ports can handle | Split into multiple pods |
| **DAC Distance Advisory** | A switch-to-switch DAC cable is longer than copper reaches at its speed (5 m at 100G, 2 m at 400G) | Switch to AOC or Fiber for longer distances |
| **AOC Distance Advisory** | A switch-to-switch AOC cable is longer than its reach (10 m at 25G, 30 m at 100G) | Switch to Fiber |
| **Server Speed Not Supported** | The server speed selected is not the one the leaf or access switch ports run at. Quantities use the port speed. | Change the switch model or the server speed |
| **Rack Capacity Exceeded** | Total U-height of devices in a rack exceeds the rack size. Reports the rack number, used U, and total U. | Reduce servers per rack, choose a smaller server U-height, or select a larger rack size |

## Fibre Channel Mode

Switch to **Fibre Channel** mode using the mode selector. The input form and BOM adapt to FC-specific parameters.

### FC Input Parameters

| Field | Description | Range / Options |
|-------|-------------|-----------------|
| **Racks** | Per-rack server count configuration (same as Ethernet) | 1--200 racks; 0--500 servers per rack |
| **HBA Ports per Server** | Number of Fibre Channel HBA ports on each server. Typically 2 for dual-fabric redundancy. | 1--8 (default 2) |
| **Storage Target Ports per Array** | FC target ports on each storage array | 2--128 (default 4) |
| **Storage Array Count** | Number of storage arrays in the fabric | 1--32 (default 1) |
| **FC Switch Model** | Brocade FC switch model | G710, G720, G730, X7-4, X7-8, 7850, G820, X8-4, X8-8 |
| **Director Ports** | Side of the rack the ports of a director face. Shown for X7-4, X7-8, X8-4 and X8-8 only, also in Converged mode; only changes the 3D rack view | At the back (default) or in front |
| **Preferred Generation** | Filter switch selection by Brocade generation | Gen 7 (64G), Gen 8 (128G), or Any |
| **ISL Ports per Switch** | Number of inter-switch link ports reserved on each switch | 0--32 (default 4) |
| **Server U-Height** | Physical height of each server in rack units | 1U, 2U, 4U, or 8U |
| **Rack Size** | Total rack unit capacity | 24U, 42U, or 50U |

### FC Bill of Materials

The FC BOM output includes:

- **Fabric A Switches** -- Number of FC switches in the primary fabric
- **Fabric B Switches** -- Number of FC switches in the secondary fabric (always matches Fabric A for symmetry)
- **Host Ports per Fabric** -- Total server-facing ports allocated per fabric
- **Storage Ports per Fabric** -- Storage-facing ports per fabric (storageTargetPorts × storageArrayCount / 2)
- **ISL Ports per Fabric** -- Inter-switch links per fabric: one per 7 host ports, and at least one per switch so the switches form a ring
- **ISL Cables** -- Total ISL cable count between switches across both fabrics
- **FC Optics Count** -- Total FC SFP/SFP+ optics required (2 per cable)
- **Director Port Blades** -- Port blades to order across both fabrics (directors only)
- **POD Licenses Required** -- Ports-on-Demand license units needed to unlock additional ports beyond the base port count. 0 if base ports are sufficient. Directors (X7-4, X7-8, X8-4, X8-8) use blade-based licensing and always show 0.
- **Fan-In Ratio** -- Host-to-storage port ratio. Broadcom recommends a maximum of 7:1 for Gen 7 switches.
- **ISL Oversubscription Ratio** -- Traffic demand vs ISL bandwidth

### FC Alerts

| Alert | Meaning | Action |
|-------|---------|--------|
| **FC Port Saturation** | Total FC host ports required exceed available ports on the selected switch model (after ISL reservation) | Choose a higher-density switch model or add more switches |
| **FC Oversubscription Exceeded** | Fan-in ratio exceeds the recommended maximum (typically 7:1). Reports the current ratio and minimum storage ports needed. | Add more storage target ports or reduce HBA ports per server |
| **ISL Underprovisioned** | Insufficient ISL ports to avoid bottleneck between switches | Increase ISL ports per switch or choose a model with more ISL capacity |

### FC Topology Diagram

The FC topology view shows a **dual-fabric layout**:

- **Fabric A** -- drawn in blue
- **Fabric B** -- drawn in orange
- Servers connect to both fabrics for redundancy
- Storage arrays connect to both fabrics

Each fabric is displayed with its switches, ISL links, server connections, and storage connections.

## Converged Mode

Switch to **Converged** mode for a unified sizing experience that combines Ethernet and FC in a single input form.

### How It Works

- Converged mode uses a single rack configuration shared by both the Ethernet and FC fabrics -- the same physical racks and servers.
- All Ethernet input fields (leaf model, spine model, connectivity type, cable type, border leafs, switch positioning, etc.) appear alongside FC input fields (FC switch model, HBA ports, storage target ports, ISL ports, preferred generation).
- **FC is optional**: set HBA Ports per Server to 0 to produce an Ethernet-only BOM. When HBA ports are greater than 0, the FC BOM is included.

### Converged BOM Output

The converged BOM contains:

- **Ethernet BOM** -- always present, identical to standalone Ethernet mode output
- **FC BOM** -- present only when HBA Ports per Server > 0; identical to standalone FC mode output; null otherwise
- **Combined Violations** -- a merged list of all Ethernet and FC alerts

## HPC Cluster Mode

Switch to **HPC Cluster** mode to size the high-speed fabrics of an HPC or AI cluster (NVIDIA InfiniBand or Ethernet, Dell and NVIDIA switches). The fabric is always designed for the **target** node count; you then say how many nodes you quote now, and the BOM splits what to order from what already exists.

### How It Works

- The compute fabric (and an optional storage fabric) is a fat tree sized from the switch radix. With 400G NICs and QM9700 switches (radix 64) at 1:1, a leaf has 32 node ports and 32 uplinks.
- **2 levels** (leaf + spine) while the endpoint count fits `spine radix x down ports` (2,048 on QM9700). One more endpoint (2,049) gives **3 levels** (leaf + aggregation + spine), up to 65,536 on QM9700. Above that, a capacity alert is raised.
- Every leaf has the same number of links to every spine. The spine count is therefore the smallest divisor of the uplinks per leaf that terminates all uplinks, with a minimum of 2 spines applied before the rounding. When rounding inflates the count, an advisory shows the required and the rounded counts.
- A separate Ethernet **frontend and OOB** network (Dell leaf/spine, as in Ethernet mode) is sized for the nodes you quote in this phase.
- Reference fixture (defaults: QM9700, 400G, 1:1, target 1,024 nodes, quote 256): 32 target leafs and 16 spines; this phase orders 8 leafs, 16 spines and 256 node-to-leaf cables. With 3,000 target nodes the fabric has 3 levels: 94 leafs, 96 aggregations and 64 spines, and 2 UFM appliances (above the 2,000-endpoint internal subnet manager limit of QM9700).

### Input Parameters

| Field | Description |
|-------|-------------|
| **Target nodes** | Final cluster size the fabric is designed for |
| **Nodes to quote** | Nodes ordered in this phase (may be 0) |
| **Nodes deployed** | Nodes already installed |
| **Spine policy** | **Day one (full spine)**: all spines are ordered with the first phase. **Pro rata**: spines grow with the leafs; leaf uplinks must be recabled later |
| **NIC (vendor)** | One of 19 NICs (NVIDIA ConnectX-6/7/8/9 and BlueField-3, Broadcom Thor) of the chosen technology, shown with its vendor prefix and an "unverified" suffix when the catalog entry lacks a confirmed spec sheet. Broadcom NICs are Ethernet only; sets the cages and links per cage |
| **Link speed** | 100, 200, 400 or 800 Gb/s, one per fabric. Only the speeds common to the NIC, the leaf and the spine are offered |
| **NICs per node** | NIC cards per node (1-16) |
| **Cabled ports per NIC** | Cages cabled on each NIC card (1 to the NIC's cage count; default all). Shown only for multi-cage NICs; each cabled cage adds its links and NIC optics |
| **Technology** | InfiniBand or Ethernet |
| **Leaf model / Spine model** | Switch models of the chosen technology only |
| **Blocking ratio (down:up)** | 1 = non-blocking (default); up to 4. Applies to the leaf tier only |
| **Node-to-leaf cable / Switch-to-switch cable** | Passive copper (DAC), Active copper, AOC or Optics |
| **Force UFM appliance** | InfiniBand only: order a UFM appliance even when the internal subnet manager suffices |
| **Enable storage fabric** | Adds a second fabric with the same fields, sized independently |
| **Frontend ports per node / OOB ports per node** | Ports of the Ethernet frontend and out-of-band network, per node |
| **Frontend connectivity / Frontend cable / Frontend leaf model** | Frontend link speed, cable type and switch models |
| **Nodes per rack / Rack size / Node height** | Physical layout of the compute racks |
| **Node-to-leaf distance (m) / Switch-to-switch distance (m)** | Used to check cable reach |

### Phases and Spine Policy

- Switch counts for a phase are the switches present after the phase minus those already present for the deployed nodes, on the target fat-tree structure.
- With **Day one**, the whole target spine layer is ordered in the first phase (16 spines in the reference fixture); later phases order leafs only.
- With **Pro rata**, the first phase of the fixture orders 4 spines instead of 16, and the later phases add spines. Each addition requires recabling.
- If nodes to quote is 0, or deployed nodes equal the target, the to-order quantities are all zero and no frontend BOM is produced.

### Reading the BOM

Each fabric shows a **Switches** table with three columns:

- **To order** -- quantities for this phase
- **Existing** -- switches for the nodes already deployed
- **Target** -- the full design

Below it, **Cabling (to order)** lists, per tier (node to leaf, leaf to upper tier, aggregation to spine) and cable medium, the links, cables, switch optics and NIC optics. A level badge shows the number of levels, technology and speed, and a ratio badge shows the blocking ratio.

### Alerts and Advisories

Violations (red) block the design of the affected fabric:

| Code | Meaning |
|------|---------|
| `HPC_NODE_COUNT_EXCEEDS_TARGET` | Deployed plus quoted nodes exceed the target |
| `HPC_SWITCH_TECH_MISMATCH` | A selected switch does not match the fabric technology |
| `HPC_SPEED_UNSUPPORTED` | A switch does not support the NIC link speed |
| `HPC_FABRIC_CAPACITY_EXCEEDED` | The endpoints exceed the 3-level capacity of the switch model |

Advisories (amber) do not block the BOM:

| Code | Meaning |
|------|---------|
| `HPC_RECABLING_REQUIRED` | This phase installs fewer spines than the target; leaf uplinks must be recabled when the rest is added |
| `HPC_REACH_EXCEEDED` | A distance exceeds the reach of the chosen cable medium |
| `HPC_UNVERIFIED_CATALOG` | A selected model comes from a catalog entry without a confirmed spec sheet |
| `HPC_SPINE_ROUNDING` | The spine count was rounded up to a divisor of the uplinks per leaf |

### Multi-plane fabrics

The **Planes** select (1, 2, 4 or 8, per compute and storage fabric) splits each node's links evenly over P identical, independent fat trees. Each plane has its own leafs, spines and aggregation switches, and UFM is applied per plane on the per-plane endpoints.

- **Even split**: links per node (NICs x cabled ports x links per port) must divide by P. Otherwise the fabric raises the blocking alert "links per node cannot be split evenly over P planes" and is not sized. Nothing is rounded.
- **Totals vs per plane**: switch counts and UFM appliances in the BOM are totals (per plane x P); the BOM panel shows the per-plane figure under the switch and UFM count cells, and the topology draws plane 1 of N (identical x N). Links, cables and optics are fabric totals with no per-plane line: switch-tier links and cables are per plane x P.
- **Racks**: only the network racks are split per plane, each plane in its own racks, with compute planes placed before storage.
- **NIC optics and copper**: node-to-leaf cables and NIC-side transceivers follow the physical NIC cages (nodes x NICs x cabled ports) and are not multiplied by P.
- P = 1 (the default) changes nothing. See ADR-0029.

### Rail-optimized fabrics

On the compute fabric, the **Architecture** select switches from Fat-tree to Rail-optimized. In a rail-optimized design, NIC n of every node in a scalable unit (SU) connects to the same rail leaf, so each SU has one leaf group per rail.

- **SUs and rails**: **Nodes per SU** is the SU size. Rails per plane = links per node / planes. Leafs are sized per **started** SU: a partly filled SU still needs its full set of rail leafs. **SUs per rail leaf** caps how many whole SUs share a rail leaf (0 = no limit).
- **Presets**: **Reference architecture** fills the fabric from an NVIDIA reference architecture and never touches node counts or phases: DGX H100/B200 SuperPOD (32 nodes per SU, QM9700, 400G InfiniBand), DGX GB200 SuperPOD (18 nodes per rack-SU, 8 racks per pod, QM9700, 400G InfiniBand), DGX GB300 SuperPOD (144 nodes per SU, Q3400-RD, 800G InfiniBand) and NVL72 GB300 Spectrum-X (18 nodes per SU, 2 SUs per rail leaf, SN5600, 2 planes of 400G). Editing any value afterwards shows "Custom". Sources are listed in `docs/reference/rail-optimized-reference-architectures.md`.
- **Partial SU**: the advisory `HPC_RAIL_PARTIAL_SU` appears when the quote or target node count does not fill its last SU, with the free slots.
- **Core tier**: with more than one spine radix of leafs per plane, or when **Leafs per pod** is set (or a preset sets it, as DGX GB200 does with 8), the design has 3 levels: pods of leafs, pod spines, then a core. Leafs per pod is capped at half the spine radix; 0 means automatic. The BOM shows the pod spines as Spine and the core as Core, and the topology draws them with the same names. In the DGX GB200 preset the "SU" is one rack of 18 nodes; the reference architecture's SU of 8 racks is one pod per rail. Leaf uplinks now follow the downlinks actually used, so NVL72 GB300 Spectrum-X needs fewer spines (4, 6 and 12 spines for 2, 4 and 8 SUs, instead of 4, 8 and 16). See ADR-0031 and the ADR-0030 amendment.
- **NVL72 spine gap**: at 4 SUs the rule gives 6 spines against 8 in the reference architecture; at 2 and 8 SUs it matches (4 and 12). See the ADR-0030 amendment.
- **Topology links**: when tiers are aggregated, the diagram links every leaf group to every pod. Leafs really connect only to the spines of their own pod; the BOM and cabling counts are exact.
- **Q3400-RD** is unverified (named only in the GB300 reference architecture). The storage fabric is always a fat tree. See ADR-0030.

### Dragonfly+ fabrics

On an InfiniBand compute fabric, the **Architecture** select offers **Dragonfly+** for very large MPI clusters (several thousand nodes), where a 3-level fat-tree costs too much in switches and optics. Nodes connect to leafs, leafs to the spines of their own group (a complete bipartite graph inside the group), and the groups are joined pairwise by global spine-to-spine links. Rail-optimized and Dragonfly+ are mutually exclusive, and the storage fabric stays a fat tree.

- **Default shape**: automatic. Each leaf sends one link to every spine of its group, a spine splits its ports between its group's leafs (half) and global links (the rest). QM9700 at 400G and 1:1 gives 32 leafs and 32 spines per group and 32 global ports per spine. Edit **Leafs per group** and **Spines per group** to change it (0 = automatic). Leafs per group is capped so each spine keeps a global port; spines per group is capped at the leaf uplinks.
- **Global links and pair links**: the group count is limited to global ports per group + 1 (each group reaches every other group). Links per group pair = floor(global ports per group / (groups - 1)). The BOM badge shows groups, shape, links per pair and the global oversubscription (down ports of a group to its global ports; "—" when spines have no global port). Global links are always optical, whatever the switch-to-switch medium.
- **Phases**: groups are built in order, and the group-pair link count is fixed on the target. Growing from 1 group to 4 therefore orders 0, then 2046 global cables, with no recabling and no `HPC_RECABLING_REQUIRED` advisory (pro-rata policy included).
- **Single group**: when the target fits in one group, `HPC_DRAGONFLY_SINGLE_GROUP` suggests a fat tree, which needs no global tier.
- **Limit**: more groups than the global ports allow raises `HPC_DRAGONFLY_GROUP_LIMIT`.
- **InfiniBand only**: switching the technology to Ethernet drops the Dragonfly+ setting and the fabric becomes a fat tree.
- **Example, Leonardo**: QM8700 at 200G, 2 endpoints per node, 4140 nodes, 18 leafs and 18 spines per group gives 23 groups, 414 leafs, 414 spines, 22 global ports per spine and 4554 global links, matching the published shape. A 398th group raises `HPC_DRAGONFLY_GROUP_LIMIT`. Mixed HDR100 and HDR speeds are not modelled. See ADR-0032.

### Catalog Notes

- **Q3200-RA** is not offered: it is two independent 36-port switches in one chassis, not one 72-port fabric switch.
- The catalog holds 21 switches (NVIDIA InfiniBand and Ethernet, Dell Ethernet) and 19 NICs. Entries without a confirmed spec sheet (for example the ConnectX-6 Dx NIC) are suffixed "unverified" in the selects and raise `HPC_UNVERIFIED_CATALOG`.
- Internal subnet manager limits: QM8700 2,048 endpoints, SB7800 and QM9700 2,000. Above the limit, UFM appliances are added.
- Saved HPC inputs from an earlier version keep their models and receive a link speed; a model that does not support it shows as a violation.
- An invalid saved profile is rejected with an alert, and export is disabled while the BOM is empty.

### Limits

- One link speed per fabric (100, 200, 400 or 800 Gb/s). Mixed-speed uplinks are a future extension (ADR-0028).
- The 1.6T switches (Z9964F-ON, SN6600) are sized as 128 x 800G. No NIC runs a 1.6T link: ConnectX-9 is 800G per port.
- The compute fabric is fat-tree, rail-optimized or Dragonfly+; the storage fabric is fat-tree only. Fat-tree levels are chosen automatically (2, then 3 when the 2-level capacity is exceeded). Rail designs have 2 or 3 levels; when the pods per plane exceed the core radix, `HPC_RAIL_POD_LIMIT` fires. Dragonfly+ (InfiniBand compute only) has 2 levels plus global links; more groups than the global ports allow raises `HPC_DRAGONFLY_GROUP_LIMIT`.
- On switches with twin-port cages the leaf split follows cages, so the achieved ratio can be slightly under the requested one: QM9700 at 4:1 gives 50 down and 14 up ports.
- The frontend network is capped at 100G.
- Power is not budgeted.
- The 3-level topology drawing is a schematic full mesh without pod or plane structure.
- The PDF body is in English; only the alerts are translated.
- UFM appliances are counted without their cabling: no cables, optics or leaf ports are added for them. Fabric switch and UFM management ports are not on the OOB switch, which is sized for node OOB ports only.
- The internal subnet manager limit compares **endpoints** (nodes x NICs per node x links per NIC) with the switch limit, not nodes. 1,200 nodes with 2 NICs each (2,400 endpoints) therefore get 2 UFM appliances.
- The frontend and OOB network uses the Ethernet engine on this phase's racks. A single quote above 16 racks (512 nodes at 32 per rack, including the default 1,024-node cluster if quoted at once) raises the Ethernet `SPINE_CAPACITY_EXCEEDED` violation. This is a limit of the frontend engine, not an HPC fabric error. The default `DAC_DISTANCE_ADVISORY` also comes from the frontend engine.
- UFM appliances are listed in the BOM, CSV and rack elevation but not drawn in the topology diagram.
- Copper cables at the switch tiers assume cage-to-cage pairing: one cable per twin cage, or `min(lower cages, upper cages)` when the two switch models differ. With a single link per leaf-spine pair the count is a lower bound.
- Some reach values (DAC at 50G and 100G lanes, active copper at 25G and 50G, AOC at 200G lanes, optics at 25G lanes) are unverified in the reference and raise `HPC_UNVERIFIED_CATALOG` with a `reach:` id.
- Dual-port NICs are sized with every port cabled by default (each node adds two links); set "Cabled ports per NIC" to 1 to cable a single port. Fiber breakout is counted as one cable per link; shared breakout cables are not modelled.

For the hardware values and sizing rules, see [HPC/AI hardware catalog](reference/hpc-ai-hardware-catalog.md), [connectors, optics and cables](reference/connectors-optics-cables.md) and ADR-0023 to ADR-0028 in `docs/adr/`.

### Reference Page

The **Reference** entry in the top navigation (`#/reference`) shows presales guides for the active mode, in the interface language (FR, EN, DE, IT). Each guide explains which model or optic to pick and when, with specs and reach values read from the same catalogs as the sizing engine, so they never drift from the BOM. Switching mode changes the tabs and selects the first one. It works offline.

| Mode | Guides |
|------|--------|
| Ethernet | Ethernet guide, Ethernet cables |
| FC SAN | FC guide, FC optics |
| Converged | Ethernet guide, FC guide, Ethernet cables, FC optics |
| HPC Cluster | HPC hardware, HPC cables, HPC reference architectures |

The audit catalogs with their verification marks (✅/⚠️/❌) stay in `docs/reference/` for support and developers; they are no longer shown in the app.

### Connectivity and sources appendix in the PDF

Every PDF report ends with a **Connectivity and sources** page, so you can justify the BOM to a customer.

- **Connectivity table**: one row per link type in the quote (for example server to leaf, leaf to spine, VLT, out-of-band; node to leaf and leaf to upper tier per HPC fabric; FC hosts and ISL). Each row gives the count, the port form factor (SFP28, QSFP28, OSFP...), the speed, the medium with its fiber grade and connector (for example "100G SR4, OM4, MPO-12"), the distance against the maximum reach, and a one-line reason. The medium follows the cable type you chose and switches from short-reach on OM4 to long-reach on OS2 when the distance exceeds the short reach. A link beyond the reach of its medium says so and matches the reach alert in the BOM, except for AOC, whose length the engine does not check (25G AOC is rated 10 m). Known limit: 400G three-tier uplinks use the generic DAC limit (5 m), which is optimistic.
- **Hardware sources**: one row per distinct model, optic or cable class, with vendor, role and source link. A model used in two roles gets one row (for example "Leaf, Spine"). Generic cables appear as "DAC (generic)".

The PDF carries no verification marks; its footer notes that some figures need confirmation before a binding quote. The audit catalogs in `docs/reference/` keep their marks for that check, and the guides in the Reference page (see [Reference Page](#reference-page)) explain each port and optic choice.

## Topology Diagram

The **Topology** tab shows an interactive network diagram. The content adapts to the active mode.

### Ethernet Topology Layout

- **Top row**: Spine switches (S5232F-ON, purple)
- **Middle row**: Leaf switch pairs -- one pair per rack (blue)
- **Bottom row**: Rack nodes (gray)

Each leaf pair is connected to all spine switches (full mesh). VLT interconnect links (dashed) connect the two leaf switches in each rack pair.

### FC Topology Layout

- **Fabric A** (blue): FC switches with ISL links, server connections, and storage connections
- **Fabric B** (orange): Mirrored layout for the secondary fabric

### Node Colors and Status

| Color | Role |
|-------|------|
| Blue | Leaf switch / Fabric A |
| Purple | Spine switch |
| Orange | Fabric B |
| Gray | OOB switch or rack |

Node border glow indicates port saturation:

| Border | Status |
|--------|--------|
| Green | Healthy -- under 80% utilization |
| Amber | Warning -- 80% or more utilization |
| Red | Saturated -- at or exceeding 100% |

### Controls

- **Fit View** -- Zoom to show all nodes
- **Reset Layout** -- Recompute and re-center the diagram
- **Legend** -- Toggle the legend panel showing node colors and status meanings
- **Pan** -- Click and drag the background
- **Zoom** -- Scroll wheel or pinch gesture

## Rack Elevation

The **Rack Elevation** tab shows the physical device placement inside individual racks.

### Using the Rack Elevation View

1. Select a rack from the dropdown (e.g., "Rack 1 -- 3 switches")
2. The rack diagram shows U-slot positions for each device. The switch positioning setting (ToR, MoR, or BoR) affects where switches are placed:
   - **ToR (Top of Rack)**: Switches at the top U-slots
   - **MoR (Middle of Rack)**: Switches in the middle U-slots
   - **BoR (Bottom of Rack)**: Switches at the bottom U-slots
3. Devices can be dragged to rearrange their U-slot positions within the rack
4. Network racks hold the other switches, one dropdown entry per rack. In Converged mode, FC switches come after the Ethernet switches in the network racks; with a single server rack they sit in that rack. FC SAN mode follows the same rule, with switches always at the top of the rack, and lists the racks that are too full above the drawing

### 3D View

Click **3D** at the top right of the Rack Elevation page to see every rack of the design side by side, to scale. The choice is remembered in this browser; **2D** is the default.

- Drag to turn, scroll or pinch to zoom.
- Click a rack, or choose it in the dropdown, to bring it to the front. The button at the top right does the same for the rack selected in the dropdown, and **All racks** goes back to the whole row. For a rack of a back row, the rows in front are hidden.
- Point at a device to see its name, model and position.
- **Back and cables** turns to the open back of the racks. Every cable of the parts list is drawn, coloured by use. Switches hang on the back rails with their ports towards you, and each cable ends on a port. FC directors have their ports in front instead when **Director Ports** says so in the input form. Links to other racks go up to the overhead tray. The paths are illustrative, not a cabling plan.
  - Only equipment that stands in a drawn rack has cables: storage arrays, the spines of the HPC frontend, HPC switches already deployed, and servers that do not fit in their rack are not shown.
  - HPC links are drawn one by one, while one copper cable of the parts list can carry two links. One management switch is drawn per rack, even when the parts list orders more.

The 3D view is for showing: devices are moved in 2D only, and manual moves there do not appear in 3D. Equipment faces are generic drawings. It needs a browser with WebGL.

**Note:** Rearranged positions are not saved -- the rack resets to default layout when you navigate away or recalculate.

## Saved Configurations

NetStack lets you save and reload named configuration profiles. Each profile captures the complete input state for a given mode (Ethernet, FC, or Converged), so you can quickly switch between different deployment scenarios without re-entering values.

### Opening the Profile Manager

Click the **folder icon** (🗁) in the top bar. A panel slides down below the top bar showing the profile manager.

### Saving a Profile

1. In the profile manager panel, type a name for your configuration, up to 100 characters (e.g., "DC-North 200 servers").
2. Click **Save**. The current inputs for the active mode are saved immediately.
3. If a profile with the same name already exists, it is **overwritten** (upsert pattern).

Loading a profile refreshes the input form. Fields an older profile does not have take their default value.

The profile stores: mode, topology (for Ethernet/Converged), total server count, and all input fields.

### Profile List

The table shows all saved profiles sorted newest first, with columns:

| Column | Description |
|--------|-------------|
| **Name** | The profile name you chose |
| **Mode** | Ethernet, Fibre Channel, or Converged |
| **Topology** | Clos or Three-Tier (Ethernet/Converged only) |
| **Servers** | Total server count across all racks |
| **Saved** | Date the profile was last saved |
| **Actions** | Load or Delete buttons |

### Loading a Profile

Click **Load** next to a profile. The panel closes and all inputs are restored to the saved values. If the profile was saved in a different mode (e.g., you are in Ethernet but the profile is FC), the mode switches automatically.

### Deleting a Profile

Click **Delete** next to a profile. A confirmation dialog appears — confirm to remove the profile permanently.

### Persistence

Profiles are saved in your browser's **localStorage** under the key `netstack-profiles`. They persist across page reloads and browser restarts. Profiles are local to your browser — they are not shared across devices.

## Exporting Results

Export buttons are located in the **top bar** (header), next to the mode selector and settings controls. They are disabled until a BOM has been calculated.

### CSV Export

Downloads the Bill of Materials as a CSV file with UTF-8 BOM encoding for Excel compatibility.

- Click the **spreadsheet icon** in the top bar to download immediately
- Open in Microsoft Excel, Google Sheets, or any spreadsheet application
- Contains separate rows for switches, cables, and transceivers
- In FC mode, exports the FC-specific BOM (switches, ISL cables, optics, POD licenses)

### PDF Report

Generates a formatted multi-page PDF report.

- Click the **document icon** in the top bar to start generation
- The first export takes a moment (the PDF library loads on first use)
- Subsequent exports in the same session are faster
- Ethernet PDF includes: sizing inputs summary, Bill of Materials table, oversubscription status, constraint violation alerts, and topology diagram screenshot
- FC PDF includes: FC sizing inputs, FC BOM, fan-in ratio, ISL oversubscription, FC alerts, and dual-fabric topology screenshots (Fabric A and Fabric B)

### Print

Prints the current view using your browser's print dialog.

- Press **Ctrl+P** (Windows/Linux) or **Cmd+P** (macOS), or click the **printer icon** in the top bar
- Navigation controls are automatically hidden for a clean printed layout
- Works with any printer or PDF virtual printer

## PWA / Offline

NetStack is a Progressive Web App. A service worker caches all application assets so you can use it without an internet connection.

### Installing as an App

1. Open NetStack in Chrome, Edge, or Safari.
2. Look for the **Install** prompt in the browser address bar (Chrome/Edge: install icon on the right side of the URL bar; Safari on iOS: Share > Add to Home Screen).
3. Click **Install** (or **Add to Home Screen**).
4. NetStack appears as a standalone app on your desktop or home screen with its own window (no browser chrome).

On Firefox, PWA installation is not natively supported -- use the site as a regular browser tab instead.

### Using Offline

Once you have loaded NetStack at least once with an internet connection, the service worker caches all assets. You can then:

- Disconnect from the internet and continue using the app
- All three modes (Ethernet, FC, Converged) work fully offline
- Inputs are saved to localStorage and persist across offline sessions
- No data is ever sent to a server -- all calculations run locally

### Update Notifications

When a new version of NetStack is deployed, the service worker detects the update. A toast notification appears at the bottom-right of the screen:

- **"App ready to work offline"** -- confirms the service worker has cached everything
- **"New content available"** -- a newer version is ready; click **Reload** to update, or **Close** to dismiss and update later

### Offline Zip from GitHub Releases

For air-gapped environments, download the latest offline zip from the GitHub Releases page. Extract and serve the files with any static HTTP server (e.g., `python -m http.server` or `npx serve`).

## Settings

### Theme

Toggle between light and dark mode using the sun/moon icon in the top-right corner. The preference is saved and restored on the next visit.

### Language

Select your language from the dropdown next to the theme toggle:

| Code | Language |
|------|----------|
| EN | English |
| FR | French (Francais) |
| DE | German (Deutsch) |
| IT | Italian (Italiano) |

The selected language is saved and restored on the next visit.

## Hardware Reference

### Dell PowerSwitch Models (Ethernet)

NetStack calculates Ethernet BOMs for the following Dell PowerSwitch models running SONiC:

| Model | Role | Server Ports | Uplink Ports | Power |
|-------|------|-------------|--------------|-------|
| S5248F-ON | Leaf (large) | 48x25G SFP28 | 4x100G QSFP28 | 647W |
| S5232F-ON | Spine | 32x100G QSFP28 | -- | 635W |
| S5224F-ON | Leaf (medium) | 24x25G SFP28 | 4x100G QSFP28 | 455W |
| S5212F-ON | Leaf (small) | 12x25G SFP28 | 3x100G QSFP28 | 304W |
| S3248T-ON | OOB Management | 48x1G RJ45 | 4x10G SFP+ | 550W |

The spine switch (S5232F-ON) is always selected automatically -- the engine scales spine count based on leaf and border leaf count. Leaf models can also serve as border leaf switches for WAN connectivity.

### Brocade FC Switch Models (Fibre Channel)

NetStack calculates FC BOMs for the following Brocade / Broadcom Fibre Channel switch models:

| Model | Gen | Speed | Total Ports | Base Ports | POD License Unit | Role |
|-------|-----|-------|-------------|------------|-------------------|------|
| G710 | 7 | 64G | 24 | 8 | 8 ports | Edge |
| G720 | 7 | 64G | 64 | 24 | 8 ports | Edge |
| G730 | 7 | 64G | 128 | 48 | 8 ports | Edge |
| X7-4 | 7 | 64G | 256 | All | Director license | Director |
| X7-8 | 7 | 64G | 512 | All | Director license | Director |
| 7850 | 7 | 64G | 24 | All | -- | Extension |
| G820 | 8 | 128G | 56 | 24 | 8 ports | Edge |
| X8-4 | 8 | 128G | 192 | All | Director license | Director |
| X8-8 | 8 | 128G | 384 | All | Director license | Director |

**POD Licensing:** Edge switches (G710, G720, G730, G820) ship with a base port count and require Ports-on-Demand licenses to unlock additional ports in increments of 8. Director-class switches (X7-4, X7-8, X8-4, X8-8) use blade-based licensing -- all ports on installed blades are active. The 7850 extension switch has all FC ports base-licensed.

**Generation filtering:** Use the Preferred Generation selector to restrict the switch model list to Gen 7 (64G) or Gen 8 (128G) models only.

## Appearance

The interface uses the "style C" look: translucent glass cards over a soft gradient background, a violet accent, and a light or dark theme (follows the system preference, switchable in the header). Equipment roles share one colour legend across the topology, rack elevation and BOM: leaf (violet), spine (blue), OOB (green), FC (amber, fabric B in rose), server and cable (slate), power. The PDF export keeps its layout; the topology image is always rendered on a white background, whatever the theme.

## Troubleshooting

### Ethernet Issues

| Symptom | Solution |
|---------|----------|
| BOM shows no results | Enter at least 1 server in a rack configuration |
| Topology diagram is blank | Enter sizing parameters in the Sizing tab first |
| Topology looks wrong or overlapping | Click **Reset Layout** in the Topology tab |
| OOB alert fires unexpectedly | Reduce servers per rack to 46 or fewer |
| Rack Capacity Exceeded alert | Reduce servers per rack, choose a smaller server U-height, or select a larger rack size (42U or 50U) |
| DAC Distance Advisory appears | Switch to AOC or Fiber if cable runs exceed 3m; consider MoR switch positioning for shorter runs |

### Fibre Channel Issues

| Symptom | Solution |
|---------|----------|
| FC BOM shows 0 switches | Verify that at least one rack has servers and HBA ports per server is >= 1 |
| FC Port Saturation alert | Choose a higher-density switch model (e.g., G730, X7-4) or reduce HBA ports per server |
| FC Oversubscription Exceeded | Add more storage target ports or reduce HBA ports per server to bring the fan-in ratio below 7:1 |
| ISL Underprovisioned alert | Increase ISL ports per switch or choose a model with higher ISL capacity |
| POD licenses show 0 but ports seem insufficient | Director-class switches have all ports active; check if the total port count matches your needs |

### PWA / Offline Issues

| Symptom | Solution |
|---------|----------|
| Install prompt does not appear | Ensure you are using HTTPS and a supported browser (Chrome, Edge, or Safari). Firefox does not support PWA install. |
| App does not work offline | Load the app at least once with an internet connection so the service worker can cache all assets |
| "New content available" keeps appearing | Click **Reload** to apply the update; the notification will stop once the new version is active |
| Stale data after update | Clear your browser cache or unregister the service worker in DevTools > Application > Service Workers |

### General Issues

| Symptom | Solution |
|---------|----------|
| PDF generation is slow | First generation loads the PDF library; subsequent exports are faster |
| Language is wrong after page reload | The language preference is saved to your browser; clear localStorage if it persists incorrectly |
| Inputs are missing after switching browsers | Inputs are stored in localStorage, which is per-browser. Export your BOM as CSV to transfer results. |

## Data Persistence

Your inputs are automatically saved in your browser's localStorage. Each mode (Ethernet, FC, Converged) stores its inputs independently. They persist across page reloads and browser restarts but are local to your browser -- no data is ever sent to any server. Inputs saved in one browser are not available in another browser or on another device.

**Named profiles** are also stored in localStorage (key: `netstack-profiles`). They are independent of the live input state -- saving a profile takes a snapshot; subsequent input changes do not update the saved profile automatically.

In addition to localStorage, the **service worker cache** stores all application assets (HTML, CSS, JavaScript, images) for offline use. This cache is managed automatically and updated when a new version of NetStack is deployed.
