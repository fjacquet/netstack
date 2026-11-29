# ADR-0024: HPC Cluster as a Composed Mode with One Radix-Driven Fat-Tree Engine

## Status
Accepted

## Date
2026-11-28

## Context
ADR-0023 scopes HPC/AI presales sizing for Dell + NVIDIA. Research (`docs/research-v7.0-hpc-ai-domain.md` §4, §10) shows the fat-tree math is the same for InfiniBand and Ethernet: it depends only on the switch radix, the blocking factor and the endpoint count. The technologies differ in catalog (switches, optics, NICs) and in a few InfiniBand-only items (subnet manager, UFM). A cluster quote also needs storage, frontend and OOB networks. The existing `calculateBOM()` can likely size the frontend and OOB networks.

Three approaches were considered:
1. **Composed "HPC Cluster" mode**: a new domain with one fat-tree engine, InfiniBand or Ethernet chosen by catalog; it reuses `calculateBOM()` for the frontend and OOB, like Converged mode.
2. InfiniBand as a strictly parallel third domain, with Ethernet HPC as an extension of the current Ethernet mode. This duplicates the fat-tree logic, and the per-rack leaf-pair engine fits leaf groups per Scalable Unit poorly.
3. Backend fabric only. This is the fastest to ship but leaves the quote incomplete (pitfall #5 in the research).

## Decision
Approach 1. A new HPC cluster domain (catalog / schemas / engine) holds a single radix-driven fat-tree engine shared by InfiniBand and Ethernet backend fabrics. It composes with the existing Ethernet engine for the frontend and OOB networks. The AI work extends this domain (rail-optimized grouping, GPU node profiles).

ADR-0009 (no shared generics between Ethernet and FC) still applies to Ethernet and FC. Within the HPC domain, InfiniBand and Ethernet share the fat-tree engine on purpose. The existing Ethernet and FC domains are not refactored.

## Consequences
- One engine to test for both fabric technologies; technology-specific items (UFM, subnet manager, optics SKUs) come from the catalog and small per-technology rules.
- A 4th entry in the mode selector, with its own persisted input store and derived result store (same pattern as Converged).
- The detailed design (inputs, storage network handling, growth sizing, UI) is in the design doc under `docs/superpowers/specs/`.
