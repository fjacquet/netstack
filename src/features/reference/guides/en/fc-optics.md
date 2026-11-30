# Fibre Channel optics

## In brief

Every Fibre Channel link uses a pair of optics and duplex fibre with LC connectors. The speed of the optic must match the speed of the switch port. The fibre grade and the distance decide the reach.

## What do the names mean?

| Term | Meaning |
|---|---|
| SW, SWL, SN | Short wave. Laser on multimode fibre, used inside a data centre. |
| LW, LWL | Long wave. Laser on single-mode fibre, used between buildings. |
| ELWL | Extended long wave. Single-mode, for the longest runs, such as inter-site links. |
| SFP, SFP+, SFP28 | The pluggable cage that holds the optic. Higher speeds use denser cages. |
| OM3, OM4, OM5 | Multimode fibre grades. A higher number reaches further. OM4 is the usual choice. |
| OS2 | Single-mode fibre grade, needed for LWL and ELWL. |
| LC | The two-fibre connector used on every Fibre Channel link. |

## Which rule does NetStack apply?

- **Short distance:** short-wave optics on OM4 multimode fibre, when the distance fits within the optic reach at that speed. Example: a short-wave optic on OM4 with duplex LC.
- **Longer distance:** long-wave optics on OS2 single-mode fibre.
- **Very long distance:** extended long-wave optics are never chosen automatically. Quote them yourself for inter-site links.
- **No distance given:** the row shows the reach only.

## Reach in the catalog

```netstack
reach fc
```

The reach of the fastest generation has not been confirmed with the vendor. Treat it as a planning figure.
