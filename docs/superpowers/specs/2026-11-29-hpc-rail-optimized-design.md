# HPC Rail-Optimized Fabrics — Design

**Date:** 2026-11-29
**Status:** Implemented 2026-11-29
**As built:** the input is a single optional `rail` object on the fabric, which replaces the spec's `architecture` field.
**Milestone:** second of three architecture projects: multi-plane (PR #31, done), then rail-optimized, then Dragonfly+.
**Builds on:** ADR-0027 (fat-tree sizing), ADR-0025 (phases), ADR-0029 (multi-plane). Branch `feat/hpc-rail-optimized`, stacked on `feat/hpc-multi-plane`.
**Research:** `docs/reference/rail-optimized-reference-architectures.md` holds the SU tables, sources, ✅/⚠️/❌ marks and gaps.

## 1. Intent

AI GPU clusters are quoted on NVIDIA's rail-optimized designs. NIC *n* of every node in a scalable unit (SU) connects to the leaf of rail *n*, so same-rail GPU traffic needs only one hop. These designs are built and bought in whole SUs. Today NetStack sizes the compute fabric as a plain fat-tree packed by endpoint count, so it has three gaps:
- it has no notion of SU or rail;
- it does not buy the leafs of a started SU;
- it does not draw or rack the fabric the way NVIDIA documents it.

This project adds a rail-optimized architecture for the compute fabric, sized from the published NVIDIA reference architectures (RAs). The goal is presales quotes that match what NVIDIA and Dell AI Factory propose.

## 2. Goals, non-goals, anti-goals

**Goals**
- Compute fabric `architecture`: `fat-tree` (default, today) or `rail-optimized`.
- Sizing in SUs, following NVIDIA's RAs.
- Three RA presets that fill the inputs: DGX H100/B200 (InfiniBand NDR), DGX GB300 (InfiniBand XDR) and Enterprise RA NVL72 GB300 (Spectrum-X, dual plane). Every field stays editable.
- Rail leafs are bought per started SU. Spines, phases, UFM and planes reuse the existing rules.
- The BOM, cabling, topology (leafs grouped by SU and labelled by rail) and rack elevation (one network rack per SU) all reflect the rail design.
- The RA tables become test fixtures. Each one either matches, or the gap is written down.

**Non-goals**
- DGX GB200 and its core tier: deferred to the Dragonfly+/core project. Its switch model is not named in the RA.
- Enterprise RA HGX B300 preset: not chosen for this version.
- Rail-optimized storage or frontend fabrics: no RA describes them.
- Storage, in-band and OOB switch counts taken from the RA tables. These fabrics keep their existing engines.
- The SU1 "31 nodes" detail (one node slot used for UFM). UFM stays a separate line item.

**Anti-goals**
- Changing any fat-tree result. `architecture` absent means fat-tree, and every current fixture must hold.
- Rounding up the quoted node count. The user's node count is kept. Only the leafs follow the started SUs.
- Hiding a mismatch with an RA. A difference between the rule and an RA table is a documented test case, not a silent tweak.

## 3. Constraints

- Same layering as the HPC mode: pure functional domain, Zod as the source of types, typed violations, TDD, i18n in 4 locales.
- The engines in `fat-tree.ts`, `phases.ts` and `cabling.ts` are reused. The spine rule is the existing divisor rounding (ADR-0027).
- The persisted store stays valid. New fields are optional, absent means fat-tree, and no version bump is needed.
- Multi-plane stays orthogonal: rails are counted within one plane.

## 4. Approaches considered

1. **Rule plus RA presets (chosen by the user).** A preset fills the inputs. The engine applies the rail rule to the leafs and the existing fat-tree rule to the spines. It works at any size, and the RA tables become tests. The cost is small gaps at sizes that don't appear in the tables.
2. RA tables as data. Each RA would carry its table of SU count to leaf, spine and core counts. This is exact on published sizes, but stops beyond them and has no rule for other models.
3. Hybrid: the table where one is published, the rule elsewhere. This is the most faithful, but leaves two sources of truth to maintain.

Rule check against the RAs, using the existing divisor-rounded spine rule:

| RA | SUs | Rule (leafs/spines) | RA (leafs/spines) | Result |
|---|---|---|---|---|
| DGX H100/B200 | 1 / 2 / 3 / 4 | 8/4 · 16/8 · 24/16 · 32/16 | same | match |
| DGX GB300 | 2 / 4 / 8 / 16 | 16/8 · 32/18 · 64/36 · 128/72 | same | match |
| NVL72 GB300 Ent. | 2 / 4 / 8 | leafs 8 · 16 · 32 | 8 · 16 · 32 | leafs match |
| NVL72 GB300 Ent. | 2 / 4 / 8 | spines 4 · 8 · 16 | 4 · 8 · 12 | match at 2 and 4 SU, gap at 8 SU (documented) |

These are SN5600 at 400G (128 logical ports, 64 down and 64 up at 1:1), dual plane with 4 rails per plane, and `susPerRailLeaf` = 2. At 8 SU the RA uses 12 spines where the rule gives 16; the RA lists 18, 9 and 6 uplinks per leaf, so it does not run every leaf port up. That gap is kept as a documented fixture.

## 5. Design (decided with the user)

### 5.1 Input
- `HPCSizingInput.compute.architecture`: `'fat-tree' | 'rail-optimized'`, optional, absent means `fat-tree`. Compute only; storage stays fat-tree.
- When rail-optimized:
  - `suNodes`: nodes per SU, an int ≥ 1;
  - `susPerRailLeaf`: an optional int ≥ 1, used to cap how many whole SUs share one rail leaf. Absent means as many SUs as fit in the leaf's down ports. NVL72 sets it to 2, because the RA populates each leaf for 2 racks although 3 would fit.
- The preset select (DGX H100/B200, DGX GB300, NVL72 GB300 Spectrum-X) writes the hardware and fabric fields:
  - NIC, NICs per node and link speed;
  - leaf and spine models;
  - planes, and `blockingRatio` forced to 1 (every RA is non-blocking);
  - node-leaf medium, `suNodes` and `susPerRailLeaf`.

  It never touches node counts or phases. Then it steps back: every field stays editable.

### 5.2 Rail rule (per plane)
- `railsPerPlane = linksPerNode / planes`, using the existing `linksPerNode`.
- `railLinksPerSU = suNodes` (one link per rail per node).
- `startedSUs(nodes) = ceil(nodes / suNodes)`, computed for each phase point (existing, after the quote, target).
- **Leafs per rail:**
  - If `railLinksPerSU ≤ down`: each rail leaf takes `k = min(floor(down / railLinksPerSU), susPerRailLeaf ?? ∞)` whole SUs, so `leafsPerRail = ceil(startedSUs / k)`.
  - Otherwise: `leafsPerRail = startedSUs × ceil(railLinksPerSU / down)`.
- `leafs per plane = railsPerPlane × leafsPerRail`. The leaf `down` and `up` split is the existing cage-aligned one for the blocking ratio.
- Spines per plane come from the existing upper-tier rule (`upperTierCount`, divisor rounding), fed with the rail leaf count directly rather than `ceil(endpoints / down)`. The day-one / pro-rata policy is unchanged:
  - day-one buys the target's spines;
  - pro-rata applies the rule to the leafs built at each phase point.
- `HPC_SPINE_ROUNDING` compares the same leaf-based figures.
- **Capacity:** rail designs stay 2-level, so the rail leafs per plane must not exceed the spine radix. Beyond that, a new blocking violation `HPC_RAIL_LEAF_LIMIT { fabric, leafs, maxLeafs }` fires (per plane). The core tier is out of scope.
- Planes, UFM per plane and all totals follow ADR-0029 unchanged.

### 5.3 Cabling
- Node-leaf links, cables and NIC-side optics use the real node count, exactly as today. Partial SUs don't add cables.
- Leaf-spine links: `leafs × up`, as today.
- Preset node-leaf medium is optics or AOC. Leafs sit in a network rack at the end of the row, so the existing reach advisory uses the distance input. Per the H100 data-center guide, DGX-to-leaf runs on multimode, 50 m maximum and 30 m recommended.

### 5.4 Outputs
- **BOM:**
  - an architecture badge "Rail-optimized · S SU · R rails";
  - switch rows unchanged in form;
  - an advisory `HPC_RAIL_PARTIAL_SU` when the last SU is not full (nodes, SU size, free slots), so the quote states that the leafs are already bought for the full SU. It is raised for the quote point (deployed + quote) and for the target, never for the existing phase.
- **Topology:** the leaf row is grouped in SU blocks labelled by rail (SU1: R1…Rn), spines above, aggregated beyond 16 per tier as today. One plane is drawn when there are several (ADR-0029).
- **Rack elevation:** one network rack per SU group, holding that group's rail leafs, with labels such as "SU 1 – rail 3". An SU group is the set of SUs served by the same rail leafs: 1 SU on DGX, 2 SUs on NVL72. Its rack label reads "SU 1–2". Spines go in their own racks. Compute comes before storage, and each plane gets its own racks.
- **CSV/PDF:** the same lines. The notes give the architecture, SUs and rails.

### 5.5 Catalog and research
- Add the **Q3400-RD** (144-port XDR) to the catalog with a source. It has the same geometry as the existing Q3400-RA: 72 twin-port OSFP224 cages, 144 × 800G, so 72 down and 72 up at 1:1. That geometry is what the GB300 fixtures assume. The DGX GB300 RA names it (✅). If its datasheet can't be found, it ships `verified: false`.
- Add a "Rail-optimized presets" table to the reference docs, with each preset's values and its RA source.
- ADR-0030, "Rail-optimized fabrics", records the rule plus presets, the started-SU leaf rule, `susPerRailLeaf`, the RA fixture results with the NVL72 spine gap, and the deferrals (GB200, core tier).

## 6. Calls made by the designer (check these)

1. One rail per node link within a plane. Rails per plane = links per node ÷ planes.
2. A rail leaf groups whole SUs. `susPerRailLeaf` exists only because the NVL72 RA under-populates its leafs.
3. Spines use the existing divisor-rounding rule. It reproduces the DGX H100 and GB300 tables exactly, and the NVL72 spine difference is accepted and documented.
4. Partial SUs raise an advisory, never a violation.
5. The SU1 = 31 nodes UFM convention is not modelled.
6. Q3400-RD is modelled with the Q3400-RA geometry (144 × 800G).
7. A preset forces a 1:1 ratio and leaves node counts alone.
8. The rail capacity limit is leafs per plane ≤ spine radix, raised as the new violation `HPC_RAIL_LEAF_LIMIT`.
9. An SU group is the set of SUs sharing rail leafs. It gets one network rack and the label "SU a–b".
10. The partial-SU advisory fires at the quote point and at the target.

## 7. Left to the builder

- The exact placement in the UI: the architecture select and the preset select within the compute fabric fields.
- The i18n keys and badge wording.
- How the topology lays out SU blocks when aggregated.
- Rack labels.
- Test fixture choices beyond the RA tables above.
