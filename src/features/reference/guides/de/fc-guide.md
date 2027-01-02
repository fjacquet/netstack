# Leitfaden Fibre Channel

## Kurz gesagt

Ein Fibre-Channel-SAN überträgt den Speicherverkehr zwischen Servern und Storage-Arrays. NetStack plant zwei unabhängige Fabrics, A und B. Jeder Server ist mit beiden verbunden, ebenso jedes Storage-Array. Fällt eine ganze Fabric aus, bleibt über die andere jeder Server mit seinem Speicher verbunden.

### Switch oder Director?

Ein Switch ist ein festes Gerät mit ein oder zwei Höheneinheiten. Ein Director ist ein Chassis mit Steckplätzen, in das man mit wachsendem SAN Blades einbaut. Wählen Sie einen Switch für kleine und mittlere SANs. Wählen Sie einen Director, wenn Sie viele Ports an einem Ort brauchen oder Kapazität ohne neue Geräte und Verkabelung ergänzen wollen.

### Was ist eine POD-Lizenz?

Feste Switches werden mit einer Basisanzahl freigeschalteter Ports geliefert. Weitere schalten Sie in Stufen frei, den sogenannten PODs, indem Sie für jede Stufe eine Lizenz kaufen. Die Basis-Ports stehen am ersten Tag zur Verfügung. Die Gesamt-Ports sind die physischen Ports am Gerät. Sie bezahlen nur die PODs, die Ihr Design braucht. Directors verwenden keine PODs, sie werden pro Blade lizenziert.

### Was ist ein ISL?

Ein Inter-Switch-Link (ISL) verbindet zwei Switches derselben Fabric. Reicht ein Switch für alle Geräte nicht aus, ergänzt NetStack Switches und ISLs. Jeder ISL belegt an beiden Enden einen Port, eine Fabric mit mehreren Switches reserviert dafür also Ports. NetStack plant die ISLs anhand der Anzahl der Host-Ports, sodass sich nicht mehr als {{fc:fanInMax}} Hosts einen ISL teilen. Eine Fabric mit mehreren Switches erhält mindestens einen ISL pro Switch: Die Switches bilden einen Ring, der den Ausfall einer Verbindung übersteht. Eine Fabric mit einem einzigen Switch hat keine.

Davon unabhängig warnt NetStack, wenn eine Fabric mehr als {{fc:fanInMax}} Host-Ports je Storage-Port hat, denn dann werden die Storage-Ports zum Engpass. Die Abhilfe sind mehr Storage-Ports, nicht mehr ISLs.

## Welches Modell wählen?

Wählen Sie die Generation nach der Geschwindigkeit, die Ihre Server und Arrays unterstützen. Wählen Sie dann einen Switch oder einen Director nach der Anzahl der Ports.

### Feste Switches

```netstack
models fc-switches
```

- **G710**: Der Einstiegs-Switch. Gut für ein kleines SAN oder ein Labor. Wenige Basis-Ports, weitere nach Bedarf freischalten.
- **G720**: Die übliche Wahl für ein mittleres SAN. Eine Höheneinheit, mit Wachstum über PODs.
- **G730**: Ein dichter Switch mit zwei Höheneinheiten für ein großes SAN ohne Director.
- **G820**: Die neueste Generation, mit der höchsten Geschwindigkeit. Für Neuaufbauten, die Reserven brauchen.
- **7850**: Nicht für Server und Storage. Er erweitert ein SAN über ein IP-Netz zwischen Standorten, für die Replikation.

### Directors

```netstack
models fc-directors
```

- **X7-4**: Ein kompakter Director für ein großes SAN auf der aktuellen Generation.
- **X7-8**: Das größte Chassis der aktuellen Generation, für einen SAN-Core.
- **X8-4**: Ein kompakter Director der neuesten Generation.
- **X8-8**: Das größte Chassis der neuesten Generation, für die größten SAN-Cores.

## Kabel und Optiken: was, wann

Fibre Channel verwendet immer Duplex-Glasfaser mit LC-Steckern. Es gibt keinen Multifaser-Stecker und kein Breakout auf der SAN-Seite.

- **Im Raum:** Short-Wave-Optiken auf Multimode-Faser, bis {{reach:fc:FC-64G-SW-SFP+}} auf OM4-Faser bei einer 64-Gbit/s-Optik. Andere Geschwindigkeiten weichen ab, siehe den Tab FC-Optiken.
- **Längere Strecken:** Long-Wave-Optiken auf Singlemode-Faser.
- **Zwischen Standorten:** Extended-Long-Wave-Optiken. NetStack wählt diese nicht für Sie aus. Kalkulieren Sie sie für Standortverbindungen selbst.

Siehe den Tab FC-Optiken für das Glossar und die genaue Regel.

## Vollständige Spezifikationen

```netstack
specs fc-all
```
