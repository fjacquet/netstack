# Leitfaden Ethernet-Netzwerk

## Kurz gesagt

NetStack plant ein Leaf-Spine-Netzwerk. Jedes Rack erhält zwei Leaf-Switches, sodass der Ausfall eines einzelnen Switches nie einen Server vom Netz trennt. Die Spine-Switches verbinden die Leafs miteinander.

- **Leafs:** 2 Leafs pro Rack.
- **Spines:** mindestens 2 Spines. Darüber hinaus mehr Spines, sobald die Leafs zahlreicher sind als die Ports eines Spines. Mit dem Standard-Spine bietet ein Spine Ports für {{eth:spinePorts}} Leafs.
- **Management:** ein Management-Switch (OOB) pro Rack, mehr, wenn das Rack mehr Ports braucht, als ein Switch bietet.
- **Kabel:** aus Links gezählt, nicht aus Ports, damit die Stückliste (BOM) nie doppelt zählt.

### Leaf-Spine oder Three-Tier?

Leaf-Spine ist der Standard. Jeder Leaf hat Uplinks zu den Spines, sodass zwei Server in verschiedenen Racks stets gleich viele Hops auseinanderliegen. Die Anzahl der Uplinks pro Leaf ist durch das gewählte Leaf-Modell begrenzt. Die Erweiterung ist einfach: Racks hinzufügen, Leafs hinzufügen.

Three-Tier (Access, Aggregation, Core) passt zu einem Campus oder einem Rechenzentrum, das bereits eine Aggregationsebene besitzt. NetStack plant es, wenn Sie die Three-Tier-Topologie wählen. Die Switches, die jede Ebene bedienen können, sind in den vollständigen Spezifikationen aufgeführt.

### Was bedeutet Oversubscription?

Sie vergleicht die Bandbreite, die die Server senden können, mit der Bandbreite, die der Leaf zu den Spines hat. Ein Verhältnis von 1:1 bedeutet: kein Engpass. Ein Verhältnis von 4:1 bedeutet, dass die Server viermal mehr senden könnten, als die Uplinks tragen. Jedes Ergebnis in NetStack zeigt dieses Verhältnis, sodass Sie beurteilen können, ob das Design zur Last passt.

## Welches Modell wählen?

Der Leaf richtet sich nach der Anzahl der Server pro Rack und deren Geschwindigkeit. Der Spine richtet sich nach der Anzahl der Leafs und der Uplink-Geschwindigkeit. Der Management-Switch ist immer derselbe.

### Leaf-Switches

```netstack
models ethernet-leaf
```

- **S5248F-ON**: Der Standard-Top-of-Rack-Leaf für ein volles Rack mit Servern an 25 Gbit/s. Hier beginnen.
- **S5224F-ON**: Für Racks mit etwa halb so vielen Servern. Gleiche Uplink-Geschwindigkeit, geringere Kosten und Leistungsaufnahme.
- **S5212F-ON**: Für kleine Racks oder Edge-Räume. Halb so breit wie ein normaler Switch, zwei passen also nebeneinander.
- **S5296F-ON**: Für sehr dichte Racks. Ein Leaf mit zwei Höheneinheiten, der doppelt so viele Server bedient wie der Standard-Leaf.
- **Z9264F-ON**: Für Server mit 100 Gbit/s Anbindung. Alle Ports laufen mit derselben Geschwindigkeit, die Aufteilung zwischen Servern und Uplinks ist also eine Designentscheidung.

### Spine-Switches

```netstack
models ethernet-spine
```

- **S5232F-ON**: Der Spine für Server-Fabrics mit 25 Gbit/s. Jeder Port nimmt einen Leaf-Uplink mit 100 Gbit/s auf.
- **Z9332F-ON**: Für größere Fabrics oder wenn die Leafs mit 400 Gbit/s Uplinks haben. Es werden weniger Spines benötigt.
- **Z9432F-ON**: Gleiche Rolle wie der Z9332F-ON, aus der neueren Dell-Generation. Für Neuaufbauten mit 400 Gbit/s die erste Wahl.

### Management-Switch

```netstack
models ethernet-oob
```

- **S3248T-ON**: Einer pro Rack. Er bedient die Management-Ports der Server (iDRAC und ähnliche) sowie die Management-Ports der Switches über einfaches Kupfer.

## Kabel und Optiken: was, wann

Die Position des Leafs in der Reihe bestimmt das Kabel. NetStack fragt die Switch-Position ab und vergleicht sie mit der Kupferreichweite.

- **Top of Rack (ToR):** der Leaf steht im selben Rack wie die Server. Ein kurzes passives Kupferkabel (DAC) genügt und ist am günstigsten. Kupfer reicht {{reach:DAC:25}} m bei 25 Gbit/s und {{reach:DAC:100}} m bei 100 Gbit/s.
- **Middle of Row (MoR):** der Leaf bedient die Racks zu beiden Seiten. Die Strecken sind länger, das Design braucht daher oft aktive optische Kabel (AOC), geeignet bis {{reach:AOC:25}} m.
- **Bottom oder End of Row (BoR):** die Server stehen mehrere Racks entfernt. Verwenden Sie Optiken auf strukturierter Verkabelung mit Glasfaser, die bis {{reach:fiber:25}} m reicht.

Überschreitet die Entfernung die Kupferreichweite, zeigt NetStack einen Hinweis am Ergebnis an. Ändern Sie den Kabeltyp oder die Switch-Position, um ihn zu beseitigen.

Siehe den Tab Ethernet-Kabel und -Optiken für das Glossar und die genaue Regel.

## Vollständige Spezifikationen

```netstack
specs ethernet-all
```
