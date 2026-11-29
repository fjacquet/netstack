# ADR-0029: HPC Multi-Plane Fabrics

## Status
Accepted

## Date
2026-11-29

## Context
Current NICs split their bandwidth into several links, each wired to an independent fabric (a plane). NVIDIA documents 1, 2 or 4 planes for ConnectX-8 on Spectrum-X, and reference architectures use two 400G planes per 800G NIC (reference catalog section 5c). Presales needs to size such fabrics. Research found no vendor document for planes on InfiniBand, on Broadcom Thor, or for 8 planes.

## Decision
1. **Multiplier model.** A fabric gets `planes` P. One plane is sized as today, on per-plane endpoints `nodes × linksPerNode / P`. Switches, UFM appliances, and the upper tiers are that plane's result times P. Levels, down, up and oversubscription are per plane, hence identical across planes.
2. **Plane set.** P is 1, 2, 4 or 8; absent means 1. 1, 2 and 4 are sourced; 8 is a sizing allowance without a vendor document. The set is fixed because the user approved it: although any even split would be arithmetically possible, a count such as 3 or 6 is not offered.
3. **Uneven split.** If `linksPerNode` is not divisible by P, the blocking violation `HPC_PLANE_SPLIT_UNEVEN` is raised and the fabric is not sized. Never round.
4. **UFM per plane.** Each InfiniBand plane is its own subnet, so the internal-SM rule applies to the per-plane endpoints, and UFM appliances are counted per plane.
5. **NIC-cage rule for optics.** Node-leaf transceivers and copper cables are counted on the physical NIC cages (`nodes × nicsPerNode × cabledCages`) and are not multiplied by P. Node-leaf links total `nodes × linksPerNode`.
6. **One-plane topology.** The topology diagram draws one plane (all planes are identical), labelled with the plane count.
7. **Single plane unchanged.** P = 1 changes nothing: every existing result stays identical.
8. **No new NIC modes.** Every sourced configuration is already expressed by the catalog's breakout modes.

## Rejected approaches
- **Explicit plane instances** (a list of per-plane fabric objects): heterogeneous planes are out of scope, so identical planes would duplicate the same inputs and drift apart.
- **Planes as fabric roles** (each plane a separate fabric in the input): breaks the one-link-speed-per-fabric model (ADR-0028), duplicates NIC selection, and loses the single per-fabric BOM.

## Consequences
- The persisted input stays backward compatible (`planes` optional, store version unchanged).
- Heterogeneous planes, adding planes in a later phase, routing/SHARP and rail grouping are out of scope.
- Plane counts 1, 2 and 4 are sourced from NVIDIA's Network Operator page, but the 4×200G per-plane speed rests on a paper only (⚠️).
- Plane counts for InfiniBand and Broadcom are modelled but unsourced; revisit when vendors publish them.
