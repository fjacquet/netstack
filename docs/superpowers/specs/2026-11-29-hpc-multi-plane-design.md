# HPC Multi-Plane Fabrics — Design

**Date:** 2026-11-29
**Status:** Implemented 2026-11-29
**Milestone:** first of three architecture projects. Order: multi-plane, then rail-optimized (sized from NVIDIA reference architectures), then Dragonfly+.
**Builds on:** `2026-11-28-hpc-cluster-mode-design.md`, ADR-0024 (composed mode), ADR-0025 (phases), ADR-0027 (fat-tree), ADR-0028 (speeds, NICs).

## 1. Intent

Presales quotes for AI training, AI inference, HPC and storage clusters, at every size, increasingly ask for a **multi-plane** backend. In a multi-plane design, each node's links are spread over P identical, independent fabrics ("planes"). Current NVIDIA guidance:
- ConnectX-8 SuperNICs run single-plane, 2-plane or 4-plane, in software (`swplb`) or hardware (`hwplb`) load-balancing mode. Spectrum-X RA 2.3 recommends hwplb on multi-plane platforms ([NVIDIA Network Operator, Spectrum-X](https://docs.nvidia.com/networking/display/kubernetes2670/spectrum-x/spectrum-x.html)).
- GB300 NVL72 designs recommend dual plane, so the fabric has no single point of failure ([Cisco Hyperfabric GB300 RA](https://www.cisco.com/c/en/us/products/collateral/data-center-networking/nexus-hyperfabric/hyperfabric-gb300-nvl72-era.html)).

Today NetStack sizes one fat-tree per fabric. A multi-plane cluster quoted that way gets the wrong switch counts and no plane structure on the drawings. This project adds the plane count to the BOM, cabling, topology and rack elevation. It is also the building block for rail-optimized designs, the next project.

## 2. Goals, non-goals, anti-goals

**Goals**
- A `planes` setting per fabric, for compute and storage. Values 1, 2, 4 or 8; default 1 = today's behaviour.
- Works for InfiniBand and Ethernet.
- Each plane is sized as an independent fat-tree carrying 1/P of the fabric's links. The fabric totals are the per-plane counts × P.
- Phases: all planes grow together. Day-one and pro-rata spine rules apply per plane.
- BOM shows "per plane × P = total" for each row. Topology draws one plane, labelled "×P". The rack elevation gives each plane its own block of network racks. CSV and PDF carry a planes column and the totals.
- Reference catalogs record the official multi-plane NIC configurations (ports per plane, speed per plane), each with ✅/⚠️ and a source.

**Non-goals**
- Heterogeneous planes (different models or speeds per plane).
- Adding planes in a later phase (going from 2 to 4 planes).
- Plane-aware routing or SHARP settings.
- Rail grouping. That is the next project.

**Anti-goals**
- Silently dropping links when they don't divide evenly over the planes. That case must be a typed violation.
- Counting the NIC-side optics or cables per plane instead of per physical cage. One cage may feed several planes.
- Changing any single-plane result. Every current fixture must still hold with `planes = 1`.

## 3. Constraints

- Same layering and rules as the HPC mode: pure functional domain, Zod as the source of types, typed violations, TDD, i18n in 4 locales.
- The fat-tree engine (`fat-tree.ts`), phases (`phases.ts`) and cabling (`cabling.ts`) are reused as-is.
- The persisted store stays valid. `planes` is optional and absent means 1, so no version bump is needed.

## 4. Approaches considered

1. **Multiplier (chosen by the user).** The engine sizes one plane with 1/P of the links and scales counts by P. It needs the least code and leaves the engine untouched. It cannot express heterogeneous planes, which no one asked for.
2. Explicit plane instances. The BOM would hold P full fabrics. That allows heterogeneous planes later, but every view would need about 3× more code.
3. Planes as extra fabric roles (compute-plane-1…). Rejected: it breaks the role model and the readability of the quote.

## 5. Design (decided with the user)

### 5.1 Input
`FabricInputSchema.planes`: an optional int, one of 1, 2, 4 or 8. Absent means 1.

### 5.2 Link split, equal distribution
- Node links: `L = nicsPerNode × cabledCages × linksPerCage(speed)`, using the existing values.
- **Violation `HPC_PLANE_SPLIT_UNEVEN`** when `L % P ≠ 0`. The fabric is then not sized, as for the other blocking violations.
- Per-plane endpoints = `nodes × L / P`. The fat-tree is designed for the target node count's per-plane endpoints, which drives levels, spines and the spine policy.

### 5.3 Counts
- Switches (leafs, aggregations, spines) are the per-plane fat-tree counts × P, for target, existing and to-order.
- **UFM / subnet manager:** each IB plane is an independent subnet. The internal-SM vs UFM rule therefore applies per plane on the per-plane endpoints, and the UFM appliances are × P.
- Cabling:
  - The switch tiers (leaf-upper, aggregation-spine) are per plane × P.
  - Node-leaf links are per plane × P, which equals `nodes × L`.
  - NIC-side transceivers and copper are counted per physical NIC cage, as today, and are not multiplied. One cage feeding several planes through a breakout is still one cage and one optic.
- Oversubscription ratio and levels are per plane, so they are identical across planes.

### 5.4 Outputs
- **BOM panel:** each switch row shows "per plane", "× P" and "total" when P > 1. A "P planes" badge sits next to the levels badge.
- **Topology:** one plane is drawn, with a "Plane 1 of P (identical ×P)" label.
- **Rack elevation:** network racks are grouped per plane: "Plane 1 – rack 1"…
- **CSV/PDF:** the switch lines carry the totals. The notes give "P planes × N per plane".

### 5.5 Catalog and research
- Research task: the official multi-plane configurations for ConnectX-8, ConnectX-9, BlueField-3 and the Broadcom NICs. That means the plane count and speed per plane (for example CX-8 800G → 2×400 or 4×200), on InfiniBand (Quantum-X800) and Ethernet (Spectrum-X RA 2.3).
- Record them in `docs/reference/hpc-ai-hardware-catalog.md` with ✅/⚠️, and add missing NIC breakout modes (such as 4×200G) to the app catalog.
- Configurations with no source stay out. Any plane count that divides the links evenly is still allowed.
- ADR-0029, "Multi-plane fabrics", records the multiplier model, the per-plane SM rule and the NIC-cage rule.

## 6. Calls made by the designer (check these)

1. Allowed plane counts are 1, 2, 4 and 8, matching NVIDIA's 2- and 4-plane modes plus headroom for 8 NICs per node.
2. An uneven split is a blocking violation, not a rounding.
3. The UFM pair is counted per plane, because each plane is its own IB subnet.
4. NIC-side optics stay counted per cage, never per plane.
5. The topology draws one plane, not P.

## 7. Left to the builder

- Exact UI placement of the planes select within the fabric fields.
- How per-plane counts reach the rack builder. It reads per-fabric `toOrder` today. Builder check note.
- The i18n keys and the BOM column layout.
- Topology and rack labels.
- The test fixture choices beyond those stated: a CX-8 2-plane case, 8 NICs over 4 planes, an uneven split and `planes = 1` identity.
