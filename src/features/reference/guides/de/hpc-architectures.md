# HPC-Fabric-Architekturen

## Kurz gesagt

NetStack plant jede Fabric (Compute und optional Storage) für eine Zielzahl von Knoten. Es zählt Switches und Kabel für die bereits installierten Knoten, für die Knoten im Angebot und für das Ziel. Die Differenz ist das, was Sie jetzt bestellen.

| Architektur | Einsatz, wenn |
|---|---|
| Fat-Tree | Allgemeiner Einsatz, jede Technologie, die Standardwahl |
| Multi-Plane | Sie mehrere unabhängige Kopien der Fabric für Ausfallsicherheit oder Bandbreite wollen |
| Rail-optimiert | GPU-Knoten, deren Adapter jeweils eine Rail bedienen, wie in NVIDIA-SuperPOD-Designs |
| Rail-optimiert mit Core-Ebene | Eine rail-optimierte Fabric, die für zwei Ebenen zu groß ist |
| Dragonfly+ | Eine sehr große InfiniBand-Compute-Fabric, bei der eine dritte Ebene zu teuer wäre |

## Fat-Tree

Ein Fat-Tree ist das allgemeine Design. Server verbinden sich mit Leaf-Switches. Jeder Leaf hat Links nach oben zu den Spine-Switches, sodass jeder Leaf jeden Spine erreicht. Die Kapazität wächst durch zusätzliche Leafs und später Spines.

- **Leaf-Aufteilung:** jeder Leaf teilt seine Ports nach dem gewählten Blocking-Verhältnis in Server-Ports (down) und Uplinks (up). Die Down-Ports werden auf ganze Cages gerundet, sodass sich die beiden Gruppen nie eine Twin-Port-Cage teilen. Ein Verhältnis von 1:1 ergibt etwa so viele Uplinks wie Server-Ports.
- **Oversubscription:** jedes Ergebnis zeigt das Verhältnis down zu up. 1:1 hat keinen Engpass, ein höheres Verhältnis spart Switches auf Kosten der Bandbreite, wenn alle Server gleichzeitig senden.
- **Zwei Ebenen:** wird verwendet, solange die Fabric in eine Spine-Ebene passt. Die Zahl der Server-Links darf den Spine-Radix mal die Down-Ports des Leafs nicht überschreiten.
- **Drei Ebenen:** darüber werden die Leafs in Pods mit einem halben Spine-Radix an Leafs gruppiert. Jeder Pod hat Aggregations-Switches, einen Satz je Leaf-Uplink, und die Spines liegen darüber. Das reicht bis zum Spine-Radix mal dem halben Spine-Radix mal den Down-Ports des Leafs.
- **Mehr als drei Ebenen:** NetStack plant das nicht und meldet, dass die Fabric-Kapazität überschritten ist. Wählen Sie einen Switch mit höherem Radix oder eine höhere Link-Geschwindigkeit.
- **Anzahl der Spines:** die Spines müssen jeden Leaf-Uplink abschließen, und jeder Leaf muss gleich viele Links zu jedem Spine haben. NetStack nimmt die kleinste Zahl, die beides erfüllt, eine zweistufige Fabric hat immer mindestens 2. Wird dadurch über den Bedarf der Ports hinaus aufgerundet, weist das Ergebnis darauf hin.
- **Stufenweises Wachstum:** die Spine-Richtlinie bestimmt, was Sie zuerst bestellen. Mit der Richtlinie day-one werden alle Spines auf einmal gekauft, eine Neuverkabelung ist nicht nötig. Mit der Richtlinie pro-rata wachsen die Spines mit den Leafs, was anfangs weniger kostet, später aber eine Neuverkabelung erfordert, und das Ergebnis warnt davor.
- **InfiniBand-Management:** ein Paar UFM-Appliances wird ergänzt, wenn die Ziel-Fabric über den internen Subnet Manager des Leafs hinausgeht.

**Einsatz:** standardmäßig. Am einfachsten zu verkabeln und zu erweitern.

## Multi-Plane-Fabrics

Ein Plane ist ein vollständiger, eigenständiger Fat-Tree. Bei mehreren Planes geht jeder Adapter-Link eines Knotens in einen Plane, sodass der Knoten die Fabric über mehrere unabhängige Netze erreicht.

- **Aufteilung:** die Zahl der Links pro Knoten muss sich ohne Rest durch die Zahl der Planes teilen lassen. Andernfalls meldet NetStack das und plant die Fabric nicht.
- **Zählung:** jeder Plane wird für seinen Anteil der Links geplant. Die Summen für Switches und Kabel sind die Summen eines Planes mal die Zahl der Planes.
- **Planes werden aus einer kurzen Liste gewählt** im Eingabeformular.

**Einsatz:** wenn ein Knoten mehrere Adapter-Links hat und Sie jede Gruppe von Links in einem eigenen Netz wollen. Ein Ausfall oder eine Überlast in einem Plane berührt die anderen nicht. Dual-Plane-Designs sind das empfohlene Layout für NVIDIA-Spectrum-X-KI-Cluster.

## Rail-optimierte Compute-Fabrics

In einem rail-optimierten Design ist jeder Adapter eines Knotens eine Rail. Alle Knoten einer Gruppe verbinden ihren ersten Adapter mit demselben Leaf-Satz, ihren zweiten Adapter mit dem nächsten Leaf-Satz und so weiter. Der Verkehr zwischen GPUs derselben Rail durchläuft einen einzigen Leaf, einen Hop, so verhalten sich kollektive Operationen auf GPU-Clustern.

- **Geltungsbereich:** nur Compute-Fabrics. Eine Storage-Fabric ignoriert die Rail-Einstellung. Funktioniert mit InfiniBand und Ethernet.
- **Scalable Unit (SU):** eine Gruppe gemeinsam verkabelter Knoten. Sie geben die Knoten pro SU ein.
- **Leaf-Sätze:** jede Rail hat eigene Leafs. Passt eine SU in die Down-Ports eines Leafs, können sich mehrere SUs einen Leaf teilen, bis zur von Ihnen gesetzten Grenze. Andernfalls verteilt sich eine SU pro Rail auf mehrere Leafs.
- **Anzahl der Leafs:** pro Plane die Rails mal die Leafs pro Rail für jede Gruppe von SUs, für jede angefangene Gruppe. Eine teilweise gefüllte SU braucht trotzdem ihren vollständigen Leaf-Satz, und das Ergebnis nennt, wie viele Knotenplätze frei sind.
- **Rails pro Plane:** die Links pro Knoten geteilt durch die Planes.
- **Zwei Ebenen:** wird verwendet, wenn die Leafs eines Planes den Spine-Radix nicht überschreiten. Die Spines folgen denselben Regeln wie beim Fat-Tree. Eine vorgegebene Pod-Größe erzwingt drei Ebenen, siehe die Core-Ebene unten.
- **Nicht mit Dragonfly+ kombinierbar:** sind beide gesetzt, wird Rail verwendet.

**Einsatz:** für GPU-Knoten mit mehreren Adaptern, wenn die Anwendung auf Rails ausgelegt ist, wie es die NVIDIA-SuperPOD-Designs sind. Für allgemeine Server mit einem Adapter verwenden Sie einen einfachen Fat-Tree.

### SuperPOD-Voreinstellungen

Voreinstellungen füllen die Fabric-Felder des Eingabeformulars mit dem Layout eines NVIDIA-Referenzdesigns: Technologie, Adapter, Adapter pro Knoten, Link-Geschwindigkeit, Switch-Modelle, Planes, Blocking-Verhältnis, das Kabelmedium Knoten zu Leaf und die Rail-Einstellungen. Sie ändern nie die Zahl der Knoten, die Phasen oder die Racks.

- **DGX H100 und B200 SuperPOD:** der klassische InfiniBand-SuperPOD mit einer Rail pro Adapter.
- **DGX GB200 SuperPOD:** ein SuperPOD, der die unten beschriebene Core-Ebene nutzt.
- **DGX GB300 SuperPOD:** der SuperPOD der XDR-Generation, auf dem Switch, den das Referenzdesign nennt.
- **NVL72 GB300 Spectrum-X:** ein Ethernet-Design mit zwei Planes.

**Einsatz:** als Ausgangspunkt für ein Angebot nach einem NVIDIA-Design. Prüfen Sie danach jedes Feld: die Modelle und die Entfernungen bestätigen Sie selbst.

```netstack
specs hpc-rail-presets
```

## Rail-optimiert mit Core-Ebene

Hat ein rail-optimierter Plane mehr Leafs als ein Spine-Radix, oder gibt das Design eine Pod-Größe vor, baut NetStack drei Ebenen. Die Leafs werden in Pods gruppiert, jeder Pod hat eigene Spine-Switches, und eine Core-Ebene verbindet die Pods.

- **Pods:** mit einer voreingestellten Pod-Größe folgt ein Pod einer Gruppe von Rails. Ohne sie mischt ein Pod die Rails und umfasst einen halben Spine-Radix an Leafs.
- **Pod-Spines und Core:** die Pod-Spines teilen die Leaf-Uplinks gleichmäßig auf, und die Core-Switches werden aus den Uplinks aller Pods gruppenweise gezählt.
- **Grenze:** ein Design kann nicht mehr Pods haben als der Spine-Radix. Darüber meldet NetStack die Pod-Grenze und plant nicht. Verwenden Sie einen Switch mit höherem Radix.

**Einsatz:** für einen großen Cluster im SuperPOD-Stil mit vielen Scalable Units, bei dem ein flacher Satz Spines nicht mehr passt.

## Dragonfly+

Eine Dragonfly+-Fabric besteht aus Gruppen. Innerhalb einer Gruppe bilden Leafs und Spines einen zweistufigen Fat-Tree. Die Spine-Ports, die nicht zu den Leafs der Gruppe führen, sind globale Ports und verbinden die Gruppen miteinander. Jedes Gruppenpaar erhält gleich viele Links.

- **Geltungsbereich:** nur InfiniBand-Compute-Fabrics. Bei Ethernet und bei Storage-Fabrics wird es ignoriert.
- **Gruppenform:** die Spines pro Gruppe entsprechen standardmäßig den Uplinks eines Leafs, die Leafs pro Gruppe der Zahl, die einen halben Spine-Radix füllt. Beides können Sie setzen.
- **Gruppen:** so viele Gruppen, wie die Leafs brauchen. Die globalen Ports einer Gruppe sind die übrigen Spine-Ports. Eine Fabric kann höchstens eine Gruppe mehr haben, als eine Gruppe globale Ports hat.
- **Gruppengrenze:** braucht das Ziel mehr Gruppen, meldet NetStack die Grenze und plant nicht. Ändern Sie die Gruppenform oder den Switch.
- **Eine Gruppe:** bei einer einzigen Gruppe gibt es keine globalen Links, und das Ergebnis vermerkt, dass ein Fat-Tree genügen würde.
- **Kabel:** die Links zwischen Gruppen sind immer Optiken.

**Einsatz:** für eine sehr große InfiniBand-Fabric, wenn eine dritte Switch-Ebene zu teuer wäre oder nicht gebaut werden kann. Im Gegenzug ist die Bandbreite zwischen zwei Gruppen auf deren direkte Links begrenzt. Setzen Sie es daher für Workloads ein, die den Großteil des Verkehrs innerhalb einer Gruppe halten, und klären Sie die Routing-Unterstützung mit Ihrem Hersteller.

## Welche Architektur wählen?

1. Beginnen Sie mit einem Fat-Tree bei der Link-Geschwindigkeit, die Ihre Adapter unterstützen.
2. Sind die Knoten GPU-Server mit einem Adapter pro GPU und nutzt die Anwendung Rails, wechseln Sie zu rail-optimiert oder starten Sie mit der passenden Voreinstellung.
3. Brauchen Sie unabhängige Netze für Ausfallsicherheit, ergänzen Sie Planes.
4. Ist die Fabric für zwei Ebenen zu groß und handelt es sich um InfiniBand, vergleichen Sie einen dreistufigen Fat-Tree, eine rail-optimierte Fabric mit Core-Ebene und Dragonfly+. Die Stückliste (BOM) zeigt die Switch- und Kabelmengen jeder Variante.
