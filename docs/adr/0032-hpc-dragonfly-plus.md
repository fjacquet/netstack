# ADR-0032: HPC Dragonfly+ Compute Fabrics

## Status
Accepted

## Date
2026-11-29

## Context
Large InfiniBand systems (CINECA Leonardo, JUPITER) use Dragonfly+ rather than a fat-tree: groups that are each a 2-level leaf/spine tree, joined by direct spine-to-spine global links. ADR-0023 left dragonfly out of scope; the amendment of 2026-11-29 brings it in for InfiniBand compute fabrics. Notation (per plane): `R` is the spine radix in logical ports, `down`/`up` come from `splitLeafPorts` (ADR-0027).

## Decision
1. **Group shape.** `S = spinesPerGroup ?? up` (capped at `up`), `lps = floor(up / S)` links from each leaf to each spine of its group, `L = leafsPerGroup ?? floor(floor(R / 2) / lps)`. Default QM9700 1:1: 32 leafs and 32 spines per group, 1 link per pair.
2. **Counts.** `leafs = ceil(endpoints / down)`, `groups = ceil(leafs / L)`, `spines = groups * S`, no aggregation tier. The design's `up` is `S * lps`, so the oversubscription ratio is `down / (S * lps)` (Leonardo approximation: 20 / 18, about 1.11:1).
3. **Global links.** Each spine keeps `R - L * lps` global ports; `G = S * max(0, R - L * lps)` per group, `maxGroups = G + 1`, `linksPerGroupPair = floor(G / (groups - 1))` (0 for one group). Total global links = `groups * (groups - 1) / 2 * linksPerGroupPair`. All three are fixed on the target. Ports lost to the floor stay stranded (default: 1024 ports per group, 341 per pair for 4 groups, 1 port unused).
4. **Limit.** `HPC_DRAGONFLY_GROUP_LIMIT { fabric, groups, maxGroups }` (blocking, compute is null) when `groups > maxGroups`. A shape that leaves spines no global port (`L * lps >= R`) gives `maxGroups` 1, so two groups or more raise it. A shape whose leaf links overfill the spine (`L * lps > R`, e.g. a stale leafs-per-group after the spines per group changed) gives `maxGroups` 0, so it is refused even as one group.
5. **Phases.** `builtGroups = ceil(builtLeafs / L)`. Spines: `day-one` buys the target spines, `pro-rata` buys `builtGroups * S`. Because `linksPerGroupPair` is fixed on the target, growing by whole groups never moves an existing cable: no `HPC_RECABLING_REQUIRED` and no `HPC_SPINE_ROUNDING`. The `global` tier at each point is `globalLinks(builtGroups)`; the order is the usual after - before difference.
6. **Global tier is optics only.** Group-to-group runs cross the hall, so the `global` tier ignores `switchMedium` and uses optics (lane of the spine, `switchDistanceM` for the reach check). `leaf-upper` keeps the chosen medium. `CABLING_TIERS` gains `global`.
7. **Single group.** `HPC_DRAGONFLY_SINGLE_GROUP { fabric }` advises when the target fits one group: the global ports are unused and a fat-tree is cheaper. `linksPerGroupPair` is 0.
8. **Scope.** Compute fabric, InfiniBand only (OpenSM routing engines `dfp` / `dfp2` target Dragonfly+). On Ethernet or on storage the input is ignored and `normalizeFabric` drops it off InfiniBand. `rail` and `dragonfly` are exclusive (schema refine on the compute and storage fields, so `parseHPCProfileInput` rejects both set). Multi-plane works per plane x P (ADR-0029). UFM rules are unchanged. No store version bump: the field is optional.
9. **BOM.** `FabricBOM.dragonfly` (per plane, null otherwise): `leafsPerGroup`, `spinesPerGroup`, `linksPerLeafSpine`, `groups`, `maxGroups`, `globalPortsPerGroup`, `linksPerGroupPair`.

## Leonardo approximation
QM8700 (40 ports at 200G), 2 NICs of 200G per node (stand-in for 4 x HDR100), `leafsPerGroup 18`, `spinesPerGroup 18`, 4140 nodes: 20 down and 18 up per leaf, 23 groups, 414 leafs, 414 spines, 396 global ports per group, 18 links per group pair, 4554 global links.

## Consequences
- Fat-tree, multi-plane and rail results are untouched.
- Dragonfly+ is a sizing model, not a routing study: the real Leonardo and JUPITER wiring is not published to port level, so counts are an estimate to check against the vendor design.
- Uneven division (`floor`) strands global ports; the BOM shows them as the difference between `globalPortsPerGroup` and the links used.
