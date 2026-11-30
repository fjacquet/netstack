# HPC cables and optics

## In brief

Every link in an HPC fabric is a cable or a pair of optics. There are four media: passive copper (DAC), active copper, active optical cable (AOC) and optics on fibre. The right one depends on the distance and on the lane speed of the switch port. Faster lanes carry less far on copper.

## What do the names mean?

| Term | Meaning |
|---|---|
| DAC | Passive direct attach copper. Cheapest and lowest power. Shortest reach. |
| ACC | Active copper cable. Copper with a signal booster in each end. Reaches a little further than DAC, at a power cost. |
| AEC | Active electrical cable. Copper with a retimer. Used at the highest speeds. |
| AOC | Active optical cable. Fibre with the optics built in. Light, one fixed length. |
| SR | Short reach, multimode fibre. Inside a room. |
| DR | Parallel single-mode fibre, one fibre per lane. Across a hall. |
| FR | Single-mode fibre with several wavelengths on one pair. Between rooms. |
| MPO | Multi-fibre connector. Carries all lanes of a parallel optic. |
| LC | Small two-fibre connector, used by FR optics. |
| QSFP28, QSFP56 | Cages with four lanes. Used for 100 and 200 Gbit/s ports. |
| QSFP-DD, QSFP112 | Cages for 400 Gbit/s ports. |
| OSFP | Larger cage for 400 and 800 Gbit/s ports. Switches often have a twin-port cage that holds two ports. |
| OSFP224 | OSFP cage with lanes of 200 Gbit/s, for 800 Gbit/s ports and the 1.6 Tbit/s switches. |
| Twin-port | One cage with two ports. A switch with 32 such cages offers 64 ports. |
| Breakout | One port split into several slower ones, with a splitter cable. |

## What is the capacity of a cage?

The capacity of a cage is the number of lanes times the speed of one lane. A cage with four lanes of 25 Gbit/s carries 100 Gbit/s. A cage with eight lanes of 100 Gbit/s carries 800 Gbit/s. Count ports for the switch size and cages for the optics: a twin-port cage is one cage but two ports.

## How far does each medium reach?

NetStack looks up the reach from the lane speed of the switch, which is the native lane of the cage. A breakout keeps the native lane row, so the figure is cautious.

```netstack
reach hpc
```

For example, passive copper reaches {{reach:hpc:dac:25}} m on a 25 Gbit/s lane but only {{reach:hpc:dac:200}} m on a 200 Gbit/s lane. Fibre optics reach {{reach:hpc:optics:100}} m on a 100 Gbit/s lane.

## Which cable for which distance?

| Distance | Choice |
|---|---|
| Same rack | Passive copper (DAC) on 100 to 400 Gbit/s ports. On 800 Gbit/s XDR ports use active copper. |
| Adjacent rack | Active copper where the table allows it, otherwise an AOC. |
| Same row | AOC or short-reach optics on multimode fibre. |
| Same hall | Parallel single-mode optics (DR) with MPO fibre. |
| Between rooms | Single-mode optics with several wavelengths (FR) on LC fibre. |

## Which rules does NetStack apply?

You choose the medium for the server-to-leaf links and for the switch-to-switch links, and the distance of each. NetStack then counts the parts and checks the distance.

- **Optics:** one transceiver at each end of every link, on the switch side and on the adapter side. They are two different parts, because switch optics and adapter optics have different heat sinks.
- **AOC:** no separate transceivers. The cable is the line in the bill of materials, one per link.
- **DAC and active copper:** no transceivers. A twin-port cage takes one splitter cable, so copper cables are counted per cage on the switch side.
- **Reach check:** if the distance you entered is longer than the reach of the medium on that lane speed, the result shows a warning with the maximum reach. The links from a server to its leaf, and from a leaf upwards, use the lane speed of the leaf. The links above that tier, and the Dragonfly+ links between groups, use the lane speed of the spine.
- **Unconfirmed figures:** some reach cells are not backed by a vendor document. A result that depends on one says so.
- **Power:** active cables and optics raise the power draw of a switch noticeably compared with passive copper. This is not in the bill of materials, so plan the power budget yourself.
- **Dragonfly+ global links:** the links between groups are always optics.
