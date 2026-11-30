# HPC-Kabel und -Optiken

## Kurz gesagt

Jeder Link in einer HPC-Fabric ist ein Kabel oder ein Optikpaar. Es gibt vier Medien: passives Kupfer (DAC), aktives Kupfer, aktives optisches Kabel (AOC) und Optiken auf Glasfaser. Die richtige Wahl hängt von der Entfernung und von der Lane-Geschwindigkeit des Switch-Ports ab. Schnellere Lanes reichen auf Kupfer weniger weit.

## Was bedeuten die Kürzel?

| Begriff | Bedeutung |
|---|---|
| DAC | Passives Direct-Attach-Kupfer. Am günstigsten, geringste Leistungsaufnahme. Kürzeste Reichweite. |
| ACC | Aktives Kupferkabel. Kupfer mit einem Signalverstärker an jedem Ende. Es braucht mehr Leistung als ein DAC. Die Reichweitentabelle zeigt, wie weit es bei jeder Lane-Geschwindigkeit reicht. |
| AOC | Active Optical Cable. Glasfaser mit eingebauten Optiken. Leicht, eine feste Länge. |
| SR | Short Reach, Multimode-Faser. Innerhalb eines Raums. |
| DR | Parallele Singlemode-Faser, eine Faser pro Lane. Quer durch eine Halle. |
| FR | Singlemode-Faser mit mehreren Wellenlängen auf einem Paar. Zwischen Räumen. |
| MPO | Multifaser-Steckverbinder. Führt alle Lanes einer parallelen Optik. |
| LC | Kleiner Zwei-Faser-Steckverbinder, von FR-Optiken verwendet. |
| QSFP28, QSFP56 | Cages mit vier Lanes. Für Ports mit 100 und 200 Gbit/s. |
| QSFP-DD, QSFP112 | Cages für Ports mit 400 Gbit/s. |
| OSFP | Größere Cage für Ports mit 400 und 800 Gbit/s. Switches haben oft eine Twin-Port-Cage, die zwei Ports aufnimmt. |
| OSFP224 | OSFP-Cage mit Lanes zu 200 Gbit/s, für Ports mit 800 Gbit/s und die 1,6-Tbit/s-Switches. |
| Twin-Port | Eine Cage mit zwei Ports. Ein Switch mit 32 solchen Cages bietet 64 Ports. |
| Breakout | Ein Port, der mit einem Splitter-Kabel in mehrere langsamere Ports aufgeteilt wird. |

## Wie groß ist die Kapazität einer Cage?

Die Kapazität einer Cage ist die Anzahl der Lanes mal die Geschwindigkeit einer Lane. Eine Cage mit vier Lanes zu 25 Gbit/s trägt 100 Gbit/s. Eine Cage mit acht Lanes zu 100 Gbit/s trägt 800 Gbit/s. Ports zählen Sie für die Switch-Größe, Cages für die Optiken: eine Twin-Port-Cage ist eine Cage, aber zwei Ports.

## Wie weit reicht jedes Medium?

NetStack ermittelt die Reichweite aus der Lane-Geschwindigkeit des Switches, also der nativen Lane der Cage. Ein Breakout behält die Zeile der nativen Lane, der Wert ist also vorsichtig.

```netstack
reach hpc
```

Beispielsweise reicht passives Kupfer {{reach:hpc:dac:25}} auf einer Lane mit 25 Gbit/s, aber nur {{reach:hpc:dac:200}} auf einer Lane mit 200 Gbit/s. Glasfaser-Optiken reichen {{reach:hpc:optics:100}} auf einer Lane mit 100 Gbit/s.

## Welches Kabel für welche Entfernung?

| Entfernung | Wahl |
|---|---|
| Gleiches Rack | Passives Kupfer (DAC) an Ports mit 100 bis 400 Gbit/s. An XDR-Ports mit 800 Gbit/s aktives Kupfer. |
| Benachbartes Rack | Aktives Kupfer, wo die Tabelle es zulässt, sonst ein AOC. |
| Gleiche Reihe | AOC oder Short-Reach-Optiken auf Multimode-Faser. |
| Gleiche Halle | Parallele Singlemode-Optiken (DR) mit MPO-Faser. |
| Zwischen Räumen | Singlemode-Optiken mit mehreren Wellenlängen (FR) auf LC-Faser. |

## Welche Regeln wendet NetStack an?

Sie wählen das Medium für die Links Server zu Leaf und für die Links zwischen Switches sowie die Entfernung jedes Links. NetStack zählt dann die Teile und prüft die Entfernung.

- **Optiken:** ein Transceiver pro genutzter Cage, an jedem Ende, auf der Switch-Seite und auf der Adapter-Seite. Es sind zwei verschiedene Teile, weil Switch-Optiken und Adapter-Optiken unterschiedliche Kühlkörper haben.
- **AOC:** keine separaten Transceiver. Das Kabel ist die Zeile in der Stückliste (BOM), eines pro Link.
- **DAC und aktives Kupfer:** keine Transceiver. Eine Twin-Port-Cage nimmt ein Splitter-Kabel auf, Kupferkabel werden daher pro Cage auf der Switch-Seite gezählt.
- **Reichweitenprüfung:** ist die eingegebene Entfernung länger als die Reichweite des Mediums bei dieser Lane-Geschwindigkeit, zeigt das Ergebnis eine Warnung mit der maximalen Reichweite. Die Links vom Server zu seinem Leaf und vom Leaf nach oben verwenden die Lane-Geschwindigkeit des Leafs. Die Links oberhalb dieser Ebene und die Dragonfly+-Links zwischen Gruppen verwenden die Lane-Geschwindigkeit des Spines.
- **Unbestätigte Werte:** einige Reichweitenwerte sind durch kein Herstellerdokument belegt. Ein Ergebnis, das davon abhängt, weist darauf hin.
- **Leistung:** aktive Kabel und Optiken erhöhen die Leistungsaufnahme eines Switches gegenüber passivem Kupfer spürbar. Das steht nicht in der Stückliste (BOM), planen Sie das Leistungsbudget daher selbst.
- **Dragonfly+-Globallinks:** die Links zwischen Gruppen sind immer Optiken.
