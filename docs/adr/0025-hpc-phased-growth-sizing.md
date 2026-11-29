# ADR-0025: HPC Phased Growth — Size for the Target, Quote the Delta

## Status
Accepted

## Date
2026-11-28

## Context
HPC customers often buy a first phase (e.g. 256 nodes) while planning a larger target (e.g. 1,024). In a fat tree, the number of levels (2 vs 3) and the spine layer depend on the **final** endpoint count. Quoting only the requested size can lead to a later 2-to-3-level migration and a full re-cabling. Later phases are added to an already-deployed fabric, which is the brownfield case covered for Ethernet by ADR-0019.

## Decision
The HPC cluster input carries two node counts, plus the brownfield logic from ADR-0019:
- **Target nodes**: drives the fabric design (levels, spine count, leaf groups).
- **Nodes for this quote**: drives what is bought in this phase.
- **Already deployed** (from ADR-0019): the existing part of the fabric is excluded from the BOM purchase quantities, but stays in topology, port and ratio calculations.

The BOM shows the quantities to order for this phase. The topology shows the full target fabric with the existing part and the future part marked as such.

## Consequences
- **Spine purchase policy is a per-quote choice** (decided 2026-11-28):
  - **Day-one spines (default):** all target spines are bought in the first phase. Later phases only add leafs, with no re-cabling.
  - **Pro-rata spines:** only the spines needed for the deployed + quoted nodes are bought. The first quote is lighter, but uplinks must be redistributed (re-cabled) at each phase; the BOM shows an advisory.
- Validation: nodes for this quote + already deployed ≤ target nodes, otherwise a typed constraint violation.
- Same visual convention as the ADR-0019 brownfield toggle.
