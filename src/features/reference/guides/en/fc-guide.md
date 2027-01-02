# Fibre Channel guide

## In brief

A Fibre Channel SAN carries storage traffic between servers and arrays. NetStack designs two independent fabrics, A and B. Each server connects to both and each storage array connects to both. If a whole fabric fails, the other keeps every server connected to its storage.

### Switch or director?

A switch is a fixed box, one or two units high. A director is a chassis with slots, where you add blades as the SAN grows. Choose a switch for small and medium SANs. Choose a director when you need many ports in one place, or want to add capacity without new boxes and cabling.

### What is a POD licence?

Fixed switches ship with a base set of ports enabled. You unlock more in steps, called PODs, by buying a licence for each step. The base ports are what you get on day one. The total ports are the physical ports on the box. You only pay for the PODs your design needs. Directors do not use PODs, they are licensed by blade.

### What is an ISL?

An inter-switch link joins two switches in the same fabric. When one switch cannot hold all the devices, NetStack adds switches and ISLs. Each ISL takes a port on both ends, so a multi-switch fabric reserves ports for them. NetStack sizes ISLs from the number of host ports, so that no more than {{fc:fanInMax}} hosts share one ISL. A multi-switch fabric gets at least one ISL per switch, so the switches form a ring that survives one link failure. A single-switch fabric has none.

Separately, NetStack warns when a fabric has more than {{fc:fanInMax}} host ports for each storage port, because the storage ports then become the bottleneck. The fix is more storage ports, not more ISLs.

## Which model to choose?

Pick the generation from the speed your servers and arrays support. Then pick a switch or a director from the number of ports.

### Fixed switches

```netstack
models fc-switches
```

- **G710**: The entry switch. Good for a small SAN or a lab. Few base ports, unlock more as needed.
- **G720**: The usual choice for a medium SAN. One unit high, with room to grow by PODs.
- **G730**: A dense two-unit switch for a large SAN without a director.
- **G820**: The newest generation, at the fastest speed. Choose it for new builds that need headroom.
- **7850**: Not for servers and storage. It extends a SAN between sites over an IP network, for replication.

### Directors

```netstack
models fc-directors
```

- **X7-4**: A compact director for a large SAN on the current generation.
- **X7-8**: The largest chassis of the current generation, for a SAN core.
- **X8-4**: A compact director on the newest generation.
- **X8-8**: The largest chassis of the newest generation, for the biggest SAN cores.

## Cables and optics: what, when

Fibre Channel always uses duplex fibre with LC connectors. There is no multi-fibre connector and no breakout on the SAN side.

- **Inside the room:** short-wave optics on multimode fibre, up to {{reach:fc:FC-64G-SW-SFP+}} on OM4 fibre for a 64 Gbit/s optic. Other speeds differ, see the FC optics tab.
- **Longer runs:** long-wave optics on single-mode fibre.
- **Between sites:** extended long-wave optics. NetStack does not choose these for you. Quote them for inter-site links.

See the FC optics tab for the glossary and the exact rule.

## Full specifications

```netstack
specs fc-all
```
