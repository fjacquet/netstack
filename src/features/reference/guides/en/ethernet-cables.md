# Ethernet cables and optics

## In brief

A link between two switches or between a server and a leaf needs a cable or a pair of optics. Three families cover almost every case: copper (DAC), active optical cable (AOC) and optics on fibre. The right choice depends on distance and speed.

## What do the names mean?

Read an optic name from left to right: speed, then the type of light, then the number of lanes.

| Term | Meaning |
|---|---|
| SR | Short reach. Laser on multimode fibre. Used inside a room. |
| LR | Long reach. Laser on single-mode fibre. Used between buildings. |
| SR4 | Short reach with four lanes. Four fibres carry data in each direction. |
| DR4 | Four lanes on single-mode fibre, one fibre per lane. Medium distance. |
| FR4 | Four wavelengths on one pair of single-mode fibres. Medium distance. |
| LR4 | Four wavelengths on one pair of single-mode fibres. Long distance. |
| SWL | Short-wave laser, the Fibre Channel name for multimode optics. |
| LWL | Long-wave laser, the Fibre Channel name for single-mode optics. |
| ELWL | Extended long-wave laser. Single-mode, for the longest runs. |
| OM3, OM4, OM5 | Grades of multimode fibre. A higher number reaches further. OM4 is the usual choice. |
| OS2 | The single-mode fibre grade. Needed for every long-reach optic. |
| LC | Small two-fibre connector. One fibre sends, one receives. |
| MPO | Multi-fibre connector. It carries all lanes of a parallel optic such as SR4. |
| DAC | Direct attach copper. A cable with the connectors built in. Cheapest, shortest. |
| AOC | Active optical cable. Fibre with the optics built in. Light and flexible, one fixed length. |

## When to use copper, AOC or optics?

| Choice | Strength | Use when |
|---|---|---|
| DAC | Cheapest, lowest power and latency | The server and its leaf are in the same rack. |
| AOC | No separate optics to buy, light cable | The leaf is a few racks away. |
| Optics on fibre | Longest reach, reusable fibre plant | Runs across the room or between rows. |

## Which rule does NetStack apply?

NetStack names the part from the distance and the link speed. The counts in the bill of materials do not change.

- **DAC selected:** passive copper while the distance is within {{reach:DAC:25}} m at 25 Gbit/s, or {{reach:DAC:100}} m at 100 Gbit/s. Beyond that the row says the distance exceeds copper reach.
- **AOC selected:** an active optical cable up to its reach. Beyond that the row says so.
- **Fibre selected:** multimode optics on OM4 for short runs, single-mode optics on OS2 for long ones. At 25 Gbit/s these are SR and LR optics with LC connectors. At 100 Gbit/s these are SR4 with MPO and LR4 with LC.
- **Between paired leafs:** a short passive copper cable.
- **Management network:** copper network cable.

## Reach in the catalog

```netstack
reach ethernet
```

The table shows the limit per cable type and link speed. Fibre reach is the single-mode figure, which is the longest option.
