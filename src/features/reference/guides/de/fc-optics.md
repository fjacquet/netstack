# Fibre-Channel-Optiken

## Kurz gesagt

Jeder Fibre-Channel-Link verwendet ein Optikpaar und Duplex-Glasfaser mit LC-Steckern. Die Geschwindigkeit der Optik muss zur Geschwindigkeit des Switch-Ports passen. Faserklasse und Entfernung bestimmen die Reichweite.

## Was bedeuten die Kürzel?

| Begriff | Bedeutung |
|---|---|
| SW, SWL, SN | Short Wave. Laser auf Multimode-Faser, innerhalb eines Rechenzentrums. |
| LW, LWL | Long Wave. Laser auf Singlemode-Faser, zwischen Gebäuden. |
| ELWL | Extended Long Wave. Singlemode, für die längsten Strecken, etwa Standortverbindungen. |
| SFP, SFP+, SFP28 | Der steckbare Käfig (Cage), der die Optik aufnimmt. Höhere Geschwindigkeiten nutzen dichtere Cages. |
| OM3, OM4, OM5 | Klassen der Multimode-Faser. Eine höhere Zahl reicht weiter. OM4 ist die übliche Wahl. |
| OS2 | Singlemode-Faserklasse, erforderlich für LWL und ELWL. |
| LC | Der Zwei-Faser-Steckverbinder auf jedem Fibre-Channel-Link. |

## Welche Regel wendet NetStack an?

- **Kurze Entfernung:** Short-Wave-Optiken auf OM4-Multimode-Faser, wenn die Entfernung innerhalb der Reichweite der Optik bei dieser Geschwindigkeit liegt. Beispiel: eine Short-Wave-Optik auf OM4 mit Duplex-LC.
- **Längere Entfernung:** Long-Wave-Optiken auf OS2-Singlemode-Faser.
- **Sehr lange Entfernung:** Extended-Long-Wave-Optiken werden nie automatisch gewählt. Kalkulieren Sie sie für Standortverbindungen selbst.
- **Keine Entfernung angegeben:** die Zeile zeigt nur die Reichweite.

## Reichweiten im Katalog

```netstack
reach fc
```
