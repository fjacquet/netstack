# ADR-0031: HPC Rail-Optimized Core Tier

## Status
Accepted

## Date
2026-11-29

## Context
ADR-0030 sized rail fabrics in 2 levels and blocked above one spine radix of leafs per plane (`HPC_RAIL_LEAF_LIMIT`). The NVIDIA reference architectures for DGX H100 (Table 3) and DGX GB200 add pod spines and a core. Notation: `R` is the spine radix in logical ports, `leafUp` the uplinks per leaf (ADR-0030 amendment).

## Decision
1. **Levels.** 2 levels when `rail.podLeafs` is absent and leafs per plane <= R. Otherwise 3 levels.
2. **Pods.** A preset sets `rail.podLeafs`: a pod follows one rail group, `pods = railsPerPlane * ceil(leafsPerRail / podLeafs)`. Automatic (absent, leafs > R): `podLeafs = floor(R / 2)`, pods mix the rails, `pods = ceil(leafs / podLeafs)`.
3. **Spines per pod.** `spinesPerPod = upperTierCount(podLeafs, leafUp, floor(R / 2))`, so each leaf reaches every pod spine equally. Pod spine uplinks: `spineUp = podLeafs * leafUp / spinesPerPod`.
4. **Core groups.** One group per pod spine (`spinesPerPod` groups). `corePerGroup = ceil(pods * spineUp / R)`, `core = spinesPerPod * corePerGroup`. There is no divisor rounding of the core: core switches may have uneven fan-out (the RA does the same).
5. **BOM tier mapping.** Leafs are leafs, pod spines are `aggregations` (`pods * spinesPerPod`), the core is `spines`. Cabling: `leaf-upper = leafs * leafUp`, `aggregation-spine = aggregations * spineUp` on the spine model. `FabricBOM.rail` gains `podLeafs`, `pods`, `spinesPerPod`, `corePerGroup` (per plane; 0 or null for 2 levels).
6. **Phases.** Built pods follow the pods formula on built leafs. Built pod spines = built pods * `spinesPerPod`. The core is the target core under `day-one`, else `spinesPerPod * ceil(builtPods * spineUp / R)` (pro-rata, with `HPC_RECABLING_REQUIRED`). `HPC_SPINE_ROUNDING` compares against `ceil(pods * spinesPerPod * spineUp / R)`.
7. **`HPC_RAIL_POD_LIMIT { fabric, pods, maxPods }`** replaces `HPC_RAIL_LEAF_LIMIT`: raised when pods per plane exceed R (each pod spine takes one uplink per pod per core port).
8. **GB200 "SU = rack".** The preset `dgx-gb200` models one rack (18 trays) as the SU with `susPerRailLeaf 1`; the RA's SU of 8 racks is one pod per rail, hence `podLeafs 8`. QM9700 for leaf and spine, 4 x CX7 400G.
9. **Cage down carried explicitly.** `RailDesign.cageDown` holds the cage-aligned down ports used for k, m and the leaf count, because the design's `down` is now the used ports (ADR-0030 amendment).

## RA checks
- DGX H100 (leafs/pod spines/core): 512 nodes 128/128/64, 1024 256/256/128, 2048 512/512/256 (Table 3). 256 nodes stays 2 levels (64/32); 288 is 3 levels.
- DGX GB200: 288 trays 64/48/18, 576 128/96/36, 1152 256/192/72, 2304 512/384/144 (6 spines per pod; core per group 3/6/12/24).
- Limits: H100 at 8224 nodes needs 65 pods against 64; GB200 at 2320 trays needs 68.
- NVL72 2-level spines change as the amendment table of ADR-0030 already records (2 SU: 4, 4 SU: 6, 8 SU: 12); 2-level DGX H100 and GB300 results are unchanged.

## Consequences
- Fat-tree and multi-plane fat-tree results are untouched.
- `rail.podLeafs` must be <= floor(R / 2): a pod spine needs a leaf-facing radix of R / 2, so larger values report `HPC_RAIL_POD_LIMIT` (its pod count is then not meaningful). The input UI caps the value.
- The QM9700 as GB200 leaf/spine is a warning-level provenance: the GB200 RA components page (dgx-superpod-components.html) names "NVIDIA Quantum QM9700 InfiniBand switches" for the compute fabric, while the network-fabrics page does not name the switch (it gives 8 leafs and 6 spines per SLG); the exact core count per group should be re-checked against the NVIDIA document before a quote (the Q3400/QM9700 entries keep their catalog `verified` flags).
- An automatic pod fills only floor(R / 2) leafs, so the rail grouping of a pod is not preserved; use a preset for rail-aligned pods.
