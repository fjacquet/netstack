# HPC fabric architectures

## In brief

NetStack sizes each fabric (compute, and optionally storage) on a target number of nodes. It counts the switches and cables at the nodes you have deployed, at the nodes in the quote, and at the target. The difference is what you order now.

| Architecture | Use it when |
|---|---|
| Fat-tree | General purpose, any technology, the default choice |
| Multi-plane | You want several independent copies of the fabric for resilience or bandwidth |
| Rail-optimized | GPU nodes whose adapters each serve one rail, as in NVIDIA SuperPOD designs |
| Rail-optimized with a core tier | A rail-optimized fabric too large for two levels |
| Dragonfly+ | A very large InfiniBand compute fabric where a third level costs too much |

## Fat-tree

A fat-tree is the general design. Servers connect to leaf switches. Each leaf has links up to spine switches, so every leaf reaches every spine. Capacity grows by adding leafs, and later spines.

- **Leaf split:** each leaf divides its ports into server ports (down) and uplinks (up) from the blocking ratio you choose. Down ports are rounded to whole cages, so the two groups never share a twin-port cage. A ratio of 1:1 gives about as many uplinks as server ports.
- **Oversubscription:** every result shows the ratio down over up. 1:1 has no bottleneck, and a higher ratio saves switches at the cost of bandwidth when all servers send at once.
- **Two levels:** used while the fabric fits one level of spines. The number of server links must not exceed the spine radix times the leaf down ports.
- **Three levels:** above that, leafs are grouped in pods of half a spine radix of leafs. Each pod has aggregation switches, one set per leaf uplink, and the spines sit above them. This holds up to the spine radix times half the spine radix times the leaf down ports.
- **Beyond three levels:** NetStack does not size it and reports that the fabric capacity is exceeded. Choose a switch with a higher radix, or a faster link speed.
- **Number of spines:** the spines must terminate every leaf uplink, and each leaf must have the same number of links to every spine. NetStack takes the smallest number that does both, and a two-level fabric always has at least 2. When this rounds the count up beyond what the ports alone need, the result says so.
- **Phased growth:** the spine policy decides what you order first. With the day-one policy, all spines are bought at once and no recabling is needed. With the pro-rata policy, spines grow with the leafs, which costs less at the start but needs recabling later, and the result warns about it.
- **InfiniBand management:** a pair of UFM appliances is added when the target fabric is beyond the internal subnet manager of the leaf.

**When to use it:** by default. It is the simplest to cable and to extend.

## Multi-plane fabrics

A plane is a complete, separate fat-tree. With several planes, each adapter link of a node goes to one plane, so the node reaches the fabric over several independent networks.

- **Split:** the number of links per node must divide evenly by the number of planes. If not, NetStack reports it and does not size the fabric.
- **Counting:** each plane is sized for its share of the links. The switch and cable totals are the totals of one plane times the number of planes.
- **Planes are chosen from a short list** in the input form.

**When to use it:** when a node has several adapter links and you want each group of links on its own network. A failure or a congestion in one plane does not touch the others. Dual-plane designs are the recommended layout for NVIDIA Spectrum-X AI clusters.

## Rail-optimized compute fabrics

In a rail-optimized design, each adapter of a node is a rail. All the nodes of a group connect their first adapter to the same leaf set, their second adapter to the next leaf set, and so on. Traffic between GPUs on the same rail crosses a single leaf, one hop, which is how collective operations behave on GPU clusters.

- **Scope:** compute fabrics only. A storage fabric ignores the rail setting. It works with InfiniBand and Ethernet.
- **Scalable unit (SU):** a group of nodes wired together. You enter the nodes per SU.
- **Leaf sets:** each rail has its own leafs. If an SU fits within the down ports of a leaf, several SUs can share one leaf, up to the limit you set. Otherwise one SU spreads over several leafs per rail.
- **Count of leafs:** per plane, the rails times the leafs per rail for each group of SUs, for every group that has been started. A partly filled SU still needs its full set of leafs, and the result tells you how many node slots are free.
- **Rails per plane:** the links per node divided by the planes.
- **Two levels:** used when the leafs of one plane do not exceed the spine radix. The spines follow the same rules as the fat-tree. Setting a pod size forces three levels, see the core tier below.
- **Not combined with Dragonfly+:** if both are set, rail is used.

**When to use it:** for GPU nodes with several adapters, when the application is built for rails, as the NVIDIA SuperPOD designs are. For general servers with one adapter, use a plain fat-tree.

### SuperPOD presets

Presets fill the fabric fields of the input form with the layout of an NVIDIA reference design: technology, adapter, adapters per node, link speed, switch models, planes, blocking ratio, the node-to-leaf cable medium and the rail settings. They never change the number of nodes, the phases or the racks.

- **DGX H100 and B200 SuperPOD:** the classic InfiniBand SuperPOD with one rail per adapter.
- **DGX GB200 SuperPOD:** a SuperPOD that uses the core tier described below.
- **DGX GB300 SuperPOD:** the XDR generation SuperPOD, on the switch that the reference design names.
- **NVL72 GB300 Spectrum-X:** an Ethernet design with two planes.

**When to use them:** as a starting point for a quote that follows an NVIDIA design. Check every field afterwards: the models and the distances are yours to confirm.

```netstack
specs hpc-rail-presets
```

## Rail-optimized with a core tier

When a rail-optimized plane has more leafs than one spine radix, or when the design sets a pod size, NetStack builds three levels. The leafs are grouped into pods, each pod has its own spine switches, and a core tier joins the pods.

- **Pods:** with a preset pod size, a pod follows one group of rails. Without it, a pod mixes the rails and holds half a spine radix of leafs.
- **Pod spines and core:** the pod spines divide the leaf uplinks evenly, and the core switches are counted from the uplinks of all pods, in groups.
- **Limit:** a design cannot have more pods than the spine radix. Beyond that NetStack reports the pod limit and does not size it. Use a switch with a higher radix.

**When to use it:** for a large SuperPOD-style cluster with many scalable units, where a flat set of spines no longer fits.

## Dragonfly+

A Dragonfly+ fabric is built from groups. Inside a group, leafs and spines form a two-level fat-tree. The spine ports that are not used toward the group's leafs are global ports, and they connect the groups to each other. Every pair of groups gets the same number of links.

- **Scope:** InfiniBand compute fabrics only. It is ignored on Ethernet and on storage fabrics.
- **Group shape:** the spines per group default to the uplinks of a leaf, and the leafs per group to the number that fills half the spine radix. You can set both.
- **Groups:** as many groups as the leafs need. The global ports of a group are the spine ports left over. A fabric can have at most one more group than the global ports of a group.
- **Group limit:** if the target needs more groups than that, NetStack reports the limit and does not size it. Change the group shape or the switch.
- **One group:** with a single group, there are no global links, and the result notes that a fat-tree would do.
- **Cables:** the links between groups are always optics.

**When to use it:** for a very large InfiniBand fabric, when a third level of switches would cost too much or cannot be built. In exchange, bandwidth between two groups is limited to their direct links, so use it for workloads that keep most traffic inside a group, and check the routing support with your vendor.

## Which architecture to choose?

1. Start with a fat-tree at the link speed your adapters support.
2. If the nodes are GPU servers with one adapter per GPU and the application uses rails, move to rail-optimized, or start from the matching preset.
3. If you need independent networks for resilience, add planes.
4. If the fabric is too large for two levels and it is InfiniBand, compare a three-level fat-tree, a rail-optimized fabric with a core tier, and Dragonfly+. The bill of materials shows the switch and cable counts of each.
