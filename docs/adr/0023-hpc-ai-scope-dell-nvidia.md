# ADR-0023: HPC & AI Cluster Sizing Scope — Presales, Dell + NVIDIA

## Status
Accepted

## Date
2026-11-28

## Context
Requests for HPC clusters (InfiniBand and Ethernet) are increasingly frequent, and AI clusters are expected next. NetStack covers Dell leaf-spine / three-tier Ethernet, Brocade FC and the Converged mode, but none of the HPC/AI architectures: non-blocking fat trees, rail-optimized GPU fabrics, twin-port OSFP cages, 400G/800G/1.6T generations, InfiniBand subnet management.

Domain research: `docs/research-v7.0-hpc-ai-domain.md`.

## Decision
- **Purpose:** presales quoting. The output stays a Bill of Materials (switches, optics, cables, appliances) with topology and rack views. Performance tuning and simulation are out of scope.
- **Vendor scope:** Dell (PowerSwitch Z-series under Enterprise SONiC) **and** NVIDIA directly (Quantum InfiniBand, Spectrum-X Ethernet, LinkX optics/cables, ConnectX NICs).
- **Order:** HPC first (InfiniBand + Ethernet), AI second, built on the HPC work.
- Other vendors (HPE Slingshot, Arista, Cisco) and dragonfly topologies are out of scope.

## Consequences
- The hardware catalog grows with NVIDIA switch families and 800G/1.6T Dell models. These generations change every ~18 months, so the JSON catalog override (ADR-0012) becomes the primary maintenance path.
- Catalog entries sourced from resellers stay flagged until checked against the vendor datasheet (see the research doc, §12 "Open gaps").
- Engine, schema and UI decisions (parallel InfiniBand domain, port model, cluster mode) are taken in later ADRs once the design is approved.

## Amendment 2026-11-29: Dragonfly+
Dragonfly+ is in scope for InfiniBand compute fabrics (ADR-0032). The earlier exclusion of dragonfly topologies no longer applies to them; Slingshot and other vendors stay out of scope.
