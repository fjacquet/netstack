# HPC-Hardware

## Kurz gesagt

Ein HPC- oder KI-Cluster hat eine Fabric, die die Rechenknoten verbindet, und oft eine zweite für den Speicher. Jede Fabric verwendet eine einzige Link-Geschwindigkeit vom Server-Adapter bis zum obersten Switch. NetStack prüft, dass Adapter, Leaf-Switch und Spine-Switch diese Geschwindigkeit unterstützen und dass die Switches zur gewählten Technologie passen.

- **Technologie:** InfiniBand oder Ethernet. Eine Fabric nutzt eine der beiden, nie beide.
- **Link-Geschwindigkeit:** 100, 200, 400 oder 800 Gbit/s. Ein Switch-Port, der schneller als der Link ist, kann aufgeteilt werden (Breakout), um ihn zu bedienen.
- **Jenseits von 800 Gbit/s:** einige Switches haben Cages für 1,6 Tbit/s. Kein Adapter betreibt einen so schnellen Link, NetStack plant diese Switches daher mit Ports von 800 Gbit/s und darunter.
- **Management-Netzwerk:** das Frontend- und Management-Netzwerk wird getrennt als Ethernet-Leaf-Spine geplant.

## InfiniBand oder Ethernet?

Wählen Sie zuerst die Technologie. Sie bestimmt, welche Switches und Adapter infrage kommen.

| | InfiniBand | Ethernet |
|---|---|---|
| Typischer Einsatz | Dedizierte Compute-Fabric für Training und eng gekoppelte Simulation | Storage-Fabrics, Inferenz und KI-Cluster auf Basis eines Ethernet-Standards |
| Switches | NVIDIA-Quantum-Serie | NVIDIA-Spectrum-Serie und Dell PowerSwitch |
| Adapter | NVIDIA ConnectX und BlueField | NVIDIA ConnectX und BlueField sowie Broadcom |
| Management | Ein Subnet Manager läuft auf dem Switch oder auf einem Paar UFM-Appliances | Jeder Switch wird einzeln verwaltet |

Rail-optimierte Compute-Fabrics funktionieren mit beiden Technologien. Dragonfly+ gibt es nur mit InfiniBand.

### Welche InfiniBand-Generationen gibt es?

Jede Generation verdoppelt die Geschwindigkeit einer Lane und damit die eines Ports.

| Generation | Port-Geschwindigkeit | Lane-Geschwindigkeit |
|---|---|---|
| EDR | 100 Gbit/s | 25 Gbit/s |
| HDR | 200 Gbit/s | 50 Gbit/s |
| NDR | 400 Gbit/s | 100 Gbit/s |
| XDR | 800 Gbit/s | 200 Gbit/s |

Die Lane-Geschwindigkeit ist wichtig, weil sie die Reichweite von Kupfer und Glasfaser festlegt. Die Werte zeigt die Kabel-Seite.

### Wann wird die UFM-Appliance benötigt?

Eine InfiniBand-Fabric braucht einen Subnet Manager. Einige Switches führen einen intern aus, bis zu einer Knotengrenze. NetStack ergänzt ein Paar UFM-Appliances, wenn die Fabric in ihrer Zielgröße über diese Grenze hinausgeht, wenn Sie es erzwingen oder wenn das Leaf-Modell keinen internen Manager hat, was bei den extern verwalteten Varianten und bei den XDR-Switches der Fall ist.

## Welchen Switch wählen?

Wählen Sie den Switch nach der benötigten Link-Geschwindigkeit und der Fabric-Größe. Der Radix (Ports pro Switch) bestimmt, wie weit eine Fabric wächst, bevor sie eine weitere Ebene braucht: eine zweistufige Fabric fasst etwa viermal so viele Server, wenn sich der Radix verdoppelt.

### InfiniBand-Switches

```netstack
models hpc-ib-switches
```

- **SB7800**: Generation EDR, für Links mit 100 Gbit/s. Älter, in bestehenden Clustern aber noch zu finden. Wählen Sie ihn, um eine installierte EDR-Fabric zu erweitern oder anzugleichen.
- **QM8700**: Generation HDR, für Links mit 200 Gbit/s. Der Subnet Manager läuft im Switch. Eine übliche Wahl für HDR-Cluster.
- **QM8790**: Gleiche Hardware wie der QM8700, wird aber extern verwaltet, eine UFM-Appliance gehört also zum Design.
- **QM9700**: Generation NDR, für Links mit 400 Gbit/s. Der übliche Leaf und Spine für aktuelle InfiniBand-Cluster. Kann auch Links mit 200 Gbit/s betreiben.
- **QM9790**: Wie der QM9700, aber extern verwaltet. Wählen Sie ihn, wenn UFM die Fabric ohnehin steuert.
- **Q3400-RA**: Generation XDR, für Links mit 800 Gbit/s. Die sehr hohe Portzahl hält große Fabrics zweistufig.
- **Q3400-RD**: Die im DGX-GB300-SuperPOD-Design genannte Variante. In Hersteller-Hardwaredokumenten nicht bestätigt, prüfen Sie sie, bevor Sie sie anbieten.

### Ethernet-Switches

```netstack
models hpc-eth-switches
```

- **SN2700**: Älterer Switch mit 100 Gbit/s. Für kleine oder bestehende Umgebungen.
- **SN3700**: Für Links mit 200 Gbit/s auf NVIDIA Spectrum.
- **SN4600C**: Dichter Switch mit 100 Gbit/s, größer als der SN2700. Für Storage- oder Frontend-Fabrics.
- **SN4700**: Für Links mit 400 Gbit/s, mit Breakout auf 200 und 100 Gbit/s.
- **SN5400**: Ein dichterer Switch mit 400 Gbit/s für größere Fabrics.
- **SN5600**: Für Links mit 800 Gbit/s mit Breakout auf 400 Gbit/s. Der Referenz-Leaf und -Spine der NVIDIA-Spectrum-X-KI-Cluster.
- **SN5610**: Gleiche Ports und Geschwindigkeiten wie der SN5600, ein Schwestermodell. Prüfen Sie in den Herstellerdokumenten die Unterschiede, die für Ihren Standort zählen, etwa Luftstrom und Leistungsaufnahme.
- **SN6600**: Neueste Generation, mit Cages für 1,6 Tbit/s. NetStack plant ihn mit Ports von 800 Gbit/s und darunter. Für die größten zweistufigen Fabrics.
- **S5232F-ON**: Dell-Switch für Links mit 100 Gbit/s. Derselbe Switch wie im Ethernet-Modus von NetStack.
- **Z9264F-ON**: Dell-Switch mit hoher Dichte für Links mit 100 Gbit/s.
- **Z9332F-ON**: Dell-Switch für Links mit 400 Gbit/s. Er bietet 100 Gbit/s per Breakout, aber keinen Modus mit 200 Gbit/s.
- **Z9432F-ON**: Dell-Switch für Links mit 400 Gbit/s, mit Breakout auf 200 und 100 Gbit/s. Die neuere Generation des Z9332F-ON.
- **Z9864F-ON**: Dell-Switch für Links mit 800 Gbit/s, mit Breakout auf 400 und 200 Gbit/s.
- **Z9964F-ON**: Dell-Switch mit Cages für 1,6 Tbit/s. NetStack plant ihn mit Ports von 800 Gbit/s und darunter.

## Welchen Adapter wählen?

Der Adapter legt die Geschwindigkeit des Knoten-Links fest und die Technologie, die er betreiben kann. Prüfen Sie die Adapter-Modi in den vollständigen Spezifikationen, denn eine Karte kann pro Cage eine Geschwindigkeit oder per Breakout mehrere bieten. Ein Broadcom-Adapter arbeitet nur mit Ethernet. Eine Karte mit zwei Cages kann zwei Switch-Ports speisen. Der Adapter muss die Fabric-Geschwindigkeit unterstützen, sonst meldet NetStack es.

## Vollständige Spezifikationen

Jeder Adapter mit seinen Modi. Die Switch-Werte stehen in den Karten oben.

```netstack
specs hpc-nics
```
