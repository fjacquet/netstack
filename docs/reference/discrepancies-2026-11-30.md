# Catalog discrepancies, 2026-11-30

Row 13 (G730 PODs) was applied in 7.6.0.

Cases where an official source disagrees with a value in `hardware.ts`, `cables.ts` or `brocade.ts`. No catalog number was changed. Each model below should carry `verified: false` (Task 2). Power figures depend on optics and fan speed; see the notes in the two catalog documents.

Where two Dell documents disagree, both are listed.

| # | Model | Field | Catalog | Source value | URL |
|---|---|---|---|---|---|
| 1 | S5248F-ON | typicalPowerW | 310 | 420 (setup guide; the spec sheet says 310) | https://dl.dell.com/topicspdf/s5200f-on_setup_pub_en-us.pdf |
| 2 | S5232F-ON | typicalPowerW | 360 | 490 (setup guide; the spec sheet says 360) | https://dl.dell.com/topicspdf/s5200f-on_setup_pub_en-us.pdf |
| 3 | S5296F-ON | switchingCapacityTbps | 6.4 | 3.2 Tbps (6.4 is full duplex; the other S5200 rows use half duplex) | https://www.delltechnologies.com/asset/en-in/products/networking/technical-support/dell_emc_networking-s5200_on_spec_sheet.pdf (mirror https://www.netsolutionworks.com/datasheets/dell_emc_networking-s5200_on_spec_sheet.pdf) |
| 4 | S3248T-ON | maxPowerW | 550 | 212 (550 W is the optional PSU rating) | https://www.dell.com/en-us/shop/ipovw/networking-s3248t-on |
| 5 | Z9332F-ON | maxPowerW | 1500 | 1244.86 (install guide; spec sheet mirror says 1500) | https://dl.dell.com/content/manual52104333-dell-emc-powerswitch-z9332f-on-installation-guide-march-2022.pdf |
| 6 | Z9332F-ON | typicalPowerW | 900 | 1004 (install guide; spec sheet mirror says 900) | same as 5 |
| 7 | Z9432F-ON | maxPowerW | 1404 | 1362 (setup guide, with 28x15 W and 4x20 W optics; the Quick Reference Guide says 1404) | https://dl.dell.com/topicspdf/networking-z9432f-on_Setup-Guide_en-us.pdf |
| 8 | G710 | maxPowerW | 150 | 105 | https://docs.broadcom.com/doc/G710-Switch-PB |
| 9 | G720 | maxPowerW | 700 | 349 | https://docs.broadcom.com/doc/G720-Switch-PB |
| 10 | G720 | typicalPowerW | 349 | 155 (32 optics) to 252 (64 optics); 349 is the brief's maximum | https://docs.broadcom.com/doc/G720-Switch-PB |
| 11 | G730 | maxPowerW | 1100 | 969 | https://docs.broadcom.com/doc/G730-Switch-PB |
| 12 | G730 | typicalPowerW | 969 | 515 (64 optics) to 675 (128 optics); 969 is the brief's maximum | https://docs.broadcom.com/doc/G730-Switch-PB |
| 13 | G730 | podLicenseUnit | 8 | 24 (two 24-port SFP+ PODs) plus one 32-port SFP-DD POD | https://docs.broadcom.com/doc/G730-Switch-PB |
| 14 | 7850 | maxPowerW | 200 | 585 | https://docs.broadcom.com/doc/7850-Extension-PB |
| 15 | G820 | maxPowerW | 650 | 478 | https://docs.broadcom.com/doc/G820-Switch-PB |
| 16 | X7-4 | maxPowerW | 2000 | 2409 (256 ports), 2277 (192 ports) | https://docs.broadcom.com/doc/X7-Director-PB |
| 17 | X7-8 | maxPowerW | 4000 | 4964 (512 ports), 4700 (384 ports) | https://docs.broadcom.com/doc/X7-Director-PB |
| 18 | X8-4 | maxPowerW | 2000 | 3571 (192 ports, typical 1946) | https://docs.broadcom.com/doc/X8-Director-PB |
| 19 | X8-4 | maxIslPorts | 16 | 8 UltraScale ICL ports (NetStack design field; ISL fan-in may still use 16) | https://docs.broadcom.com/doc/X8-Director-PB |
| 20 | X8-8 | maxPowerW | 4000 | 7233 (384 ports, typical 4000) | https://docs.broadcom.com/doc/X8-Director-PB |
| 21 | X8-8 | maxIslPorts | 32 | 16 UltraScale ICL ports (same note as 19) | https://docs.broadcom.com/doc/X8-Director-PB |

Not counted as discrepancies (recorded in the catalog documents):
- FC-32G-SW-SFP28: Broadcom names the module SFP+ (naming only, https://docs.broadcom.com/doc/GA-DS-2048).
- AOC 30 m and 128G SWL 100 m: no official source found, so `verified: false` for lack of a source, not because of a contradiction.
- DAC 25G = 3 m is within IEEE 802.3by (at least 3 m for CR-S, at least 5 m for CR): conservative, not wrong.

## Transceiver guide additions (Task 1, connectivity justification)

| # | Model | Field | Catalog | Source value | URL |
|---|---|---|---|---|---|
| 22 | CABLE_CATALOG AOC | maxDistanceM | 30 (all speeds 25/100) | 25G: Dell lists SFP28 AOC at 7 m and 10 m only (30 m exists only as a third-party Legrand part); 100G: Dell lists QSFP28 AOC at 30 m (470-ABPJ), so 30 m holds for 100G only | https://www.dell.com/en-us/shop/dell-networking-cable-sfp28-to-sfp28-25gbe-active-optical-optics-included-10-meter/apd/470-acik/pc-accessories ; https://dell.com/en-in/shop/dell-networking-cable-qsfp28-to-qsfp28-100gbe-active-optical-cable-optics-included-30-meter/apd/470-abpj/wifi-and-networking |
| 23 | FC-128G-SW-SFP+ | maxDistanceM | 100 | No Broadcom or FC-PI-8 figure read; Wikipedia lists "0-100 m" (secondary) | https://en.wikipedia.org/wiki/Fibre_Channel |
| 24 | 100GBASE-SR4 reach | OM4 | 100 m (used in the variant rules) | Secondary sources disagree: Wikipedia 100 m; one vendor page 150 m. 100 m kept (IEEE 802.3bm objective for OM4) | https://en.wikipedia.org/wiki/100_Gigabit_Ethernet |
| 25 | FC SWL multimode reach | OM3 | not modelled (catalog is OM4 only) | 32G and 64G: 70 m on OM3, 100 m on OM4/OM5 (already in fc-hardware-catalog.md); 16G: 100 m OM3, 125 m OM4 (Wikipedia) | https://en.wikipedia.org/wiki/Fibre_Channel |
