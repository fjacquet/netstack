# ADR-0028: HPC Speed Range and NIC Vendors

## Status
Accepted

## Date
2026-11-29

## Context
v7.0 modelled 400G and 800G links with NVIDIA NICs only (ADR-0023). Presales also needs 100G and 200G fabrics, and 1.6T hardware has appeared (Dell Z9964F-ON, NVIDIA SN6600). Research (research §13) found that no NIC and no InfiniBand port runs a 1.6T link: ConnectX-9 is 800G per port, and 1.6T is cage capacity or per-GPU aggregate. Broadcom Thor NICs are common in Dell Ethernet servers.

## Decision
1. **Speed set.** Link speeds are 100, 200, 400 and 800G, one speed per fabric. 1600 is cage capacity only (twin-port 2x800G or one OSFP224 cage) and never a link speed; Z9964F-ON and SN6600 are sized at 800G and below. Mixed-speed uplinks are future work.
2. **Broadcom NICs (Ethernet only).** This widens ADR-0023 (Dell + NVIDIA scope): Broadcom Thor, Thor2 and Thor Ultra NICs are added with Ethernet modes only. Switches stay Dell + NVIDIA.
3. **Reach rule.** Reach is keyed by the switch's native lane speed (25, 50, 100, 200G). A breakout keeps the native lane row, which is conservative where a slower breakout would allow longer copper.
4. **Verification policy (extends ADR-0026).** A model is `verified: true` only if an official vendor document gives its figures. A vendor-authored document retrieved from a mirror (CDW, reseller hosting) counts as official; cite the vendor URL and the mirror. Anything without such a document is `verified: false` and raises `HPC_UNVERIFIED_CATALOG`. Liquid-cooled, co-packaged-optics and busbar models stay documented in the reference but out of the catalog.

## Consequences
- The catalog implementer transcribes the machine summary in `hpc-ai-hardware-catalog.md` section 5b.
- NIC modes are per technology and per cage, so the same NIC can offer different speeds in InfiniBand and Ethernet.
- A future mixed-speed milestone must revisit rule 1 and the lane-speed rule.
- Dell PDFs return 403 to default scripted fetches but can be fetched with a browser User-Agent; prefer the Dell-hosted URL when reachable.

## Amendment 2026-11-29
- Dual-port NICs are sized with every port cabled: a 2-port card (for example P2100G or CX7-2P-200) adds two links per node and is billed two cages of NIC optics.
- Fiber breakout is counted as one cable per link (parked; shared breakout cables are not modelled).
- `optics@25` joins the unverified reach set: reach at 25G lanes depends on the optic type (SR4 100 m vs DR 500 m).
- Cabled cages per NIC are configurable (`cabledCagesPerNic`, default all cages); links and NIC optics scale with the cabled count.
