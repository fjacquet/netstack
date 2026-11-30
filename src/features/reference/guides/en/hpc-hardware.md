# HPC hardware

## In brief

An HPC or AI cluster has one fabric that joins the compute nodes, and often a second one for storage. Each fabric uses a single link speed from the server adapter to the top switch. NetStack checks that the adapter, the leaf switch and the spine switch all support that speed, and that the switches match the chosen technology.

- **Technology:** InfiniBand or Ethernet. A fabric uses one of the two, never both.
- **Link speed:** 100, 200, 400 or 800 Gbit/s. A switch port that is faster than the link can be split (breakout) to serve it.
- **Beyond 800 Gbit/s:** some switches have cages rated at 1.6 Tbit/s. No adapter runs a link that fast, so NetStack sizes those switches at 800 Gbit/s ports and below.
- **Management network:** the frontend and management network is sized separately, as an Ethernet leaf-spine.

## InfiniBand or Ethernet?

Choose the technology first. It decides which switches and adapters you can pick.

| | InfiniBand | Ethernet |
|---|---|---|
| Typical use | Dedicated compute fabric for training and tightly coupled simulation | Storage fabrics, inference, and AI clusters built on an Ethernet standard |
| Switches | NVIDIA Quantum series | NVIDIA Spectrum series and Dell PowerSwitch |
| Adapters | NVIDIA ConnectX and BlueField | NVIDIA ConnectX and BlueField, and Broadcom |
| Management | A subnet manager runs on the switch, or on a pair of UFM appliances | Each switch is managed on its own |

Rail-optimized compute fabrics work with both technologies. Dragonfly+ is InfiniBand only.

### What are the InfiniBand generations?

Each generation doubles the speed of one lane, and with it the speed of a port.

| Generation | Port speed | Lane speed |
|---|---|---|
| EDR | 100 Gbit/s | 25 Gbit/s |
| HDR | 200 Gbit/s | 50 Gbit/s |
| NDR | 400 Gbit/s | 100 Gbit/s |
| XDR | 800 Gbit/s | 200 Gbit/s |

The lane speed matters because it sets the copper and fibre reach. The cables page shows the figures.

### When is the UFM appliance needed?

An InfiniBand fabric needs a subnet manager. Some switches run one internally, up to a node limit. NetStack adds a pair of UFM appliances when the fabric at its target size goes beyond that limit, when you force it, or when the leaf model has no internal manager, which is the case for the externally managed variants and for the XDR switches.

## Which switch to choose?

Match the switch to the link speed you need and to the fabric size. The radix (ports per switch) sets how far a fabric grows before it needs another level: a two-level fabric holds about four times as many servers when the radix doubles.

### InfiniBand switches

```netstack
models hpc-ib-switches
```

- **SB7800**: EDR generation, for 100 Gbit/s links. Older and still found in existing clusters. Pick it to extend or match an installed EDR fabric.
- **QM8700**: HDR generation, for 200 Gbit/s links. The subnet manager runs inside the switch. A common choice for HDR clusters.
- **QM8790**: Same hardware as the QM8700 but managed from outside, so a UFM appliance is part of the design.
- **QM9700**: NDR generation, for 400 Gbit/s links. The usual leaf and spine for current InfiniBand clusters. Can also run 200 Gbit/s links.
- **QM9790**: Same as the QM9700 but managed from outside. Choose it when UFM runs the fabric anyway.
- **Q3400-RA**: XDR generation, for 800 Gbit/s links. Its very high port count keeps large fabrics at two levels.
- **Q3400-RD**: The variant named in the DGX GB300 SuperPOD design. Not confirmed in vendor hardware documents, so check it before you quote it.

### Ethernet switches

```netstack
models hpc-eth-switches
```

- **SN2700**: Legacy 100 Gbit/s switch. Pick it for small or existing builds.
- **SN3700**: For 200 Gbit/s links on NVIDIA Spectrum.
- **SN4600C**: Dense 100 Gbit/s switch, larger than the SN2700. For storage or frontend fabrics.
- **SN4700**: For 400 Gbit/s links, with breakout to 200 and 100 Gbit/s.
- **SN5400**: A denser 400 Gbit/s switch for larger fabrics.
- **SN5600**: For 800 Gbit/s links with breakout to 400 Gbit/s. The reference leaf and spine of NVIDIA Spectrum-X AI clusters.
- **SN5610**: Same ports and speeds as the SN5600, with a different power supply arrangement. Choose by data centre airflow and power rules.
- **SN6600**: Latest generation, with cages rated at 1.6 Tbit/s. NetStack sizes it at 800 Gbit/s ports and below. For the largest two-level fabrics.
- **S5232F-ON**: Dell switch for 100 Gbit/s links. The same switch used in the Ethernet mode of NetStack.
- **Z9264F-ON**: Dell high-density switch for 100 Gbit/s links.
- **Z9332F-ON**: Dell switch for 400 Gbit/s links. It offers 100 Gbit/s by breakout but no 200 Gbit/s mode.
- **Z9432F-ON**: Dell switch for 400 Gbit/s links, with breakout to 200 and 100 Gbit/s. The newer generation of the Z9332F-ON.
- **Z9864F-ON**: Dell switch for 800 Gbit/s links, with breakout to 400 and 200 Gbit/s. Dell positions it for fabrics of several thousand GPUs.
- **Z9964F-ON**: Dell switch with cages rated at 1.6 Tbit/s. NetStack sizes it at 800 Gbit/s ports and below.

## Which adapter to choose?

The adapter sets the speed of the node link and the technology it can run. Check the adapter modes in the full specifications, since a card may offer one speed per cage or several by breakout. A Broadcom adapter runs Ethernet only. A card with two cages can feed two switch ports. The adapter must support the fabric speed, or NetStack reports it.

## Full specifications

Every adapter and its modes. The switch figures are in the cards above.

```netstack
specs hpc-nics
```
