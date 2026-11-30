# Ethernet network guide

## In brief

NetStack designs a leaf-spine network. Each rack gets two leaf switches, so a single switch failure never cuts a server off. The spine switches join the leafs together.

- **Leafs:** 2 leafs per rack.
- **Spines:** at least 2 spines. Beyond that, more spines whenever the leafs outnumber the ports of one spine. With the default spine, one spine has ports for {{eth:spinePorts}} leafs.
- **Management:** one management (OOB) switch per rack, more when the rack needs more ports than one switch offers.
- **Cables:** counted from links, not from ports, so the bill of materials never double counts.

### Leaf-spine or three-tier?

Leaf-spine is the default. Each leaf has uplinks to the spines, so any two servers in different racks are the same number of hops apart. The number of uplinks per leaf is capped by what the leaf model offers. It is simple to grow: add racks, add leafs.

Three-tier (access, aggregation, core) fits a campus or a data centre that already has an aggregation layer. NetStack sizes it when you pick the three-tier topology. The switches that can serve each tier are listed in the full specifications.

### What does oversubscription mean?

It compares the bandwidth the servers can send with the bandwidth the leaf has towards the spines. A ratio of 1:1 means no bottleneck. A ratio of 4:1 means servers could send four times more than the uplinks carry. Every result in NetStack shows this ratio, so you can judge whether the design fits the workload.

## Which model to choose?

Pick the leaf from the number of servers per rack and their speed. Pick the spine from the number of leafs and the uplink speed. The management switch is always the same.

### Leaf switches

```netstack
models ethernet-leaf
```

- **S5248F-ON**: The standard top-of-rack leaf for a full rack of servers on 25 Gbit/s. Start here.
- **S5224F-ON**: For racks with about half as many servers. Same uplink speed, lower cost and power.
- **S5212F-ON**: For small racks or edge rooms. Half the width of a normal switch, so two fit side by side.
- **S5296F-ON**: For very dense racks. A two-unit leaf that carries twice the servers of the standard leaf.
- **Z9264F-ON**: For servers connected at 100 Gbit/s. Every port runs at the same speed, so the split between servers and uplinks is a design choice.

### Spine switches

```netstack
models ethernet-spine
```

- **S5232F-ON**: The spine for 25 Gbit/s server fabrics. Each port takes one 100 Gbit/s leaf uplink.
- **Z9332F-ON**: For larger fabrics or when the leafs uplink at 400 Gbit/s. Fewer spines are needed.
- **Z9432F-ON**: Same role as the Z9332F-ON, from the newer Dell generation. Choose it for new builds at 400 Gbit/s.

### Management switch

```netstack
models ethernet-oob
```

- **S3248T-ON**: One per rack. It carries the server management ports (iDRAC and similar) and the switch management ports on plain copper.

## Cables and optics: what, when

Where the leaf sits in the row decides the cable. NetStack asks for the switch position and compares it with the copper reach.

- **Top of rack (ToR):** the leaf is in the same rack as the servers. Short passive copper (DAC) is enough and cheapest. Copper reaches {{reach:DAC:25}} m at 25 Gbit/s and {{reach:DAC:100}} m at 100 Gbit/s.
- **Middle of row (MoR):** the leaf serves the racks on both sides. Runs are longer, so the design often needs active optical cables, good for up to {{reach:AOC:25}} m.
- **Bottom or end of row (BoR):** servers are several racks away. Use optics on structured fibre, which reaches up to {{reach:fiber:25}} m.

When the distance goes beyond copper reach, NetStack raises an advisory on the result. Change the cable type or the switch position to clear it.

See the Ethernet cables and optics tab for the glossary and the exact rule.

## Full specifications

```netstack
specs ethernet-all
```
