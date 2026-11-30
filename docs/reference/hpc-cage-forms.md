# Reference — HPC cage form factors per model

**Purpose:** gives the `cage` enum value for each id in `HPC_SWITCH_CATALOG` and `HPC_NIC_CATALOG` (`src/domain/catalog/hpc.ts`). Task 2 reads this table.
**Updated:** 2026-11-30
**Enum:** `OSFP | OSFP224 | QSFP112 | QSFP56 | QSFP28 | QSFP-DD | SFP28`
**Marks:** ✅ the cage name comes from an official vendor document (see `hpc-ai-hardware-catalog.md` for the page); ⚠️ mapped to the nearest enum value (note given).

Full per-model sources, URLs and speeds: `hpc-ai-hardware-catalog.md` section 5 (switches) and section 6 (NICs). Cage/optic background: `connectors-optics-cables.md` section 2.

## Switches

| modelId | cage | Mark | Note |
|---|---|---|---|
| SB7800 | QSFP28 | ✅ | 36 cages |
| QM8700 | QSFP56 | ✅ | 40 cages |
| QM8790 | QSFP56 | ✅ | |
| QM9700 | OSFP | ✅ | twin-port, 32 cages |
| QM9790 | OSFP | ✅ | |
| Q3400-RA | OSFP224 | ✅ | twin-port, 72 cages |
| Q3400-RD | OSFP224 | ⚠️ | assumed as Q3400-RA (model unverified) |
| SN2700 | QSFP28 | ✅ | |
| SN3700 | QSFP56 | ✅ | |
| SN4600C | QSFP28 | ✅ | |
| SN4700 | QSFP-DD | ✅ | |
| SN5400 | QSFP-DD | ⚠️ | NVIDIA names it QSFP56-DD (8×50G); same cage as QSFP-DD |
| SN5600 | OSFP | ✅ | 8×100G lanes |
| SN5610 | OSFP | ✅ | |
| SN6600 | OSFP224 | ⚠️ | NVIDIA says "OSFP" cages carrying 200G lanes (800G ports); Dell's equivalent Z9964F-ON says OSFP224 |
| S5232F-ON | QSFP28 | ✅ | |
| Z9264F-ON | QSFP28 | ✅ | |
| Z9332F-ON | QSFP-DD | ⚠️ | Dell names it QSFP56-DD (8×50G); same cage as QSFP-DD |
| Z9432F-ON | QSFP-DD | ✅ | |
| Z9864F-ON | OSFP | ⚠️ | Dell spec sheet says OSFP112 (8×100G), which is the OSFP cage with 100G lanes; the enum has no OSFP112. The SONiC matrix says QSFP112-DD: spec sheet used |
| Z9964F-ON | OSFP224 | ✅ | Dell quick reference |

## NICs

| modelId | cage | Mark | Note |
|---|---|---|---|
| CX7-OSFP | OSFP | ✅ | 1 cage |
| CX7-QSFP112 | QSFP112 | ✅ | 1 cage |
| CX7-2P-200 | QSFP112 | ✅ | 2 cages |
| CX8-C8180 | OSFP | ✅ | single-port RHS OSFP |
| CX8-C8240 | QSFP112 | ✅ | |
| CX8-C8220 | QSFP112 | ✅ | |
| CX9-C9180 | OSFP224 | ✅ | |
| CX9-C9240 | QSFP112 | ✅ | |
| CX6-VPI-200 | QSFP56 | ✅ | |
| CX6-VPI-200-2P | QSFP56 | ✅ | |
| CX6DX-100 | QSFP56 | ⚠️ | PNY linecard only (model unverified) |
| BF3-B3140H | QSFP112 | ✅ | |
| BF3-B3220 | QSFP112 | ✅ | |
| BF3-B3240 | QSFP112 | ✅ | |
| P2100G | QSFP56 | ✅ | Broadcom Thor |
| P1200G | QSFP56 | ✅ | |
| P1400GD | QSFP-DD | ⚠️ | Broadcom names it QSFP112-DD (4×100G electrical in a -DD housing); not in the enum, nearest is QSFP-DD |
| P2200G | QSFP112 | ✅ | |
| P1800GO | OSFP | ✅ | OSFP-RHS (riding-heat-sink flavour of OSFP) |
