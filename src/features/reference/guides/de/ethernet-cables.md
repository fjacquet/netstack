# Ethernet-Kabel und -Optiken

## Kurz gesagt

Ein Link zwischen zwei Switches oder zwischen einem Server und seinem Leaf braucht ein Kabel oder ein Optikpaar. Drei Familien decken fast jeden Fall ab: Kupfer (DAC), aktives optisches Kabel (AOC) und Optiken auf Glasfaser. Die richtige Wahl hängt von Entfernung und Geschwindigkeit ab.

## Was bedeuten die Kürzel?

Eine Optikbezeichnung liest man von links nach rechts: Geschwindigkeit, dann die Art des Lichts, dann die Anzahl der Lanes.

| Begriff | Bedeutung |
|---|---|
| SR | Short Reach. Laser auf Multimode-Faser. Innerhalb eines Raums. |
| LR | Long Reach. Laser auf Singlemode-Faser. Zwischen Gebäuden. |
| SR4 | Short Reach mit vier Lanes. Vier Fasern übertragen in jeder Richtung die Daten. |
| DR4 | Vier Lanes auf Singlemode-Faser, eine Faser pro Lane. Mittlere Entfernung. |
| FR4 | Vier Wellenlängen auf einem Singlemode-Faserpaar. Mittlere Entfernung. |
| LR4 | Vier Wellenlängen auf einem Singlemode-Faserpaar. Große Entfernung. |
| SWL | Short-Wave Laser, der Fibre-Channel-Name für Multimode-Optiken. |
| LWL | Long-Wave Laser, der Fibre-Channel-Name für Singlemode-Optiken. |
| ELWL | Extended Long-Wave Laser. Singlemode, für die längsten Strecken. |
| OM3, OM4, OM5 | Klassen der Multimode-Faser. Eine höhere Zahl reicht weiter. OM4 ist die übliche Wahl. |
| OS2 | Die Singlemode-Faserklasse. Für jede Long-Reach-Optik erforderlich. |
| LC | Kleiner Steckverbinder für zwei Fasern. Eine Faser sendet, eine empfängt. |
| MPO | Multifaser-Steckverbinder. Er führt alle Lanes einer parallelen Optik wie SR4. |
| DAC | Direct Attach Copper. Ein Kabel mit fest verbauten Steckern. Am günstigsten, am kürzesten. |
| AOC | Active Optical Cable. Glasfaser mit eingebauten Optiken. Leicht und flexibel, eine feste Länge. |

## Wann Kupfer, AOC oder Optiken?

| Wahl | Stärke | Einsatz, wenn |
|---|---|---|
| DAC | Am günstigsten, geringste Leistungsaufnahme und Latenz | Server und Leaf im selben Rack stehen. |
| AOC | Keine separaten Optiken zu kaufen, leichtes Kabel | Der Leaf einige Racks entfernt ist. |
| Optiken auf Glasfaser | Größte Reichweite, wiederverwendbare Faserinfrastruktur | Strecken quer durch den Raum oder zwischen Reihen. |

## Welche Regel wendet NetStack an?

NetStack bestimmt das Teil aus Entfernung und Link-Geschwindigkeit. Die Mengen in der Stückliste (BOM) ändern sich nicht.

- **DAC gewählt:** passives Kupfer, solange die Entfernung innerhalb von {{reach:DAC:25}} m bei 25 Gbit/s oder {{reach:DAC:100}} m bei 100 Gbit/s liegt. Darüber hinaus weist die Zeile darauf hin, dass die Entfernung die Kupferreichweite überschreitet.
- **AOC gewählt:** ein aktives optisches Kabel bis zu seiner Reichweite. Darüber hinaus weist die Zeile darauf hin.
- **Glasfaser gewählt:** Multimode-Optiken auf OM4 für kurze Strecken, Singlemode-Optiken auf OS2 für lange. Bei 25 Gbit/s sind das SR- und LR-Optiken mit LC-Steckern. Bei 100 Gbit/s sind es SR4 mit MPO und LR4 mit LC.
- **Zwischen gepaarten Leafs:** ein kurzes passives Kupferkabel.
- **Management-Netzwerk:** Kupfer-Netzwerkkabel.

## Reichweiten im Katalog

```netstack
reach ethernet
```

Die Tabelle zeigt die Grenze je Kabeltyp und Link-Geschwindigkeit. Die Glasfaser-Reichweite ist der Singlemode-Wert, die längste Option.
