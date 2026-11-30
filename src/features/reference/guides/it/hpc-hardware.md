# Hardware HPC

## In sintesi

Un cluster HPC o AI ha una fabric che collega i nodi di calcolo, e spesso una seconda per lo storage. Ogni fabric usa un'unica velocità di collegamento, dalla scheda di rete del server fino allo switch di livello più alto. NetStack verifica che scheda, switch leaf e switch spine supportino tale velocità e che gli switch corrispondano alla tecnologia scelta.

- **Tecnologia:** InfiniBand o Ethernet. Una fabric usa l'una o l'altra, mai entrambe.
- **Velocità di collegamento:** 100, 200, 400 o 800 Gbit/s. Una porta di switch più veloce del collegamento può essere suddivisa (breakout) per servirlo.
- **Oltre 800 Gbit/s:** alcuni switch hanno cage previste per 1,6 Tbit/s. Nessuna scheda gestisce un collegamento così veloce, quindi NetStack dimensiona questi switch con porte a 800 Gbit/s e inferiori.
- **Rete di gestione:** la rete frontend e di gestione è dimensionata separatamente, come leaf-spine Ethernet.

## InfiniBand o Ethernet?

Si sceglie prima la tecnologia. Essa determina quali switch e schede si possono scegliere.

| | InfiniBand | Ethernet |
|---|---|---|
| Uso tipico | Fabric di calcolo dedicata per training e simulazioni strettamente accoppiate | Fabric di storage, inferenza e cluster AI basati su uno standard Ethernet |
| Switch | Serie NVIDIA Quantum | Serie NVIDIA Spectrum e Dell PowerSwitch |
| Schede | NVIDIA ConnectX e BlueField | NVIDIA ConnectX e BlueField, e Broadcom |
| Gestione | Un subnet manager gira sullo switch, o su una coppia di appliance UFM | Ogni switch è gestito singolarmente |

Le fabric di calcolo rail-optimized funzionano con entrambe le tecnologie. Il Dragonfly+ è solo InfiniBand.

### Quali sono le generazioni InfiniBand?

Ogni generazione raddoppia la velocità di una lane, e con essa quella di una porta.

| Generazione | Velocità della porta | Velocità di lane |
|---|---|---|
| EDR | 100 Gbit/s | 25 Gbit/s |
| HDR | 200 Gbit/s | 50 Gbit/s |
| NDR | 400 Gbit/s | 100 Gbit/s |
| XDR | 800 Gbit/s | 200 Gbit/s |

La velocità di lane conta perché fissa la portata di rame e fibra. La pagina dei cavi riporta i valori.

### Quando serve l'appliance UFM?

Una fabric InfiniBand ha bisogno di un subnet manager. Alcuni switch ne eseguono uno internamente, fino a un limite di nodi. NetStack aggiunge una coppia di appliance UFM quando la fabric alla dimensione obiettivo supera tale limite, quando lo si impone, o quando il modello di leaf non ha un manager interno, come accade per le varianti a gestione esterna e per gli switch XDR.

## Quale switch scegliere?

Si abbina lo switch alla velocità di collegamento richiesta e alla dimensione della fabric. Il radix (porte per switch) determina fin dove una fabric cresce prima di richiedere un altro livello: una fabric a due livelli ospita circa quattro volte più server quando il radix raddoppia.

### Switch InfiniBand

```netstack
models hpc-ib-switches
```

- **SB7800**: Generazione EDR, per collegamenti a 100 Gbit/s. Più datato, ma ancora presente nei cluster esistenti. Da scegliere per estendere o affiancare una fabric EDR installata.
- **QM8700**: Generazione HDR, per collegamenti a 200 Gbit/s. Il subnet manager gira dentro lo switch. Una scelta comune per i cluster HDR.
- **QM8790**: Stesso hardware del QM8700 ma gestito dall'esterno, quindi un'appliance UFM fa parte del progetto.
- **QM9700**: Generazione NDR, per collegamenti a 400 Gbit/s. Il leaf e lo spine abituali dei cluster InfiniBand attuali. Può funzionare anche a 200 Gbit/s.
- **QM9790**: Come il QM9700 ma gestito dall'esterno. Da scegliere quando UFM governa comunque la fabric.
- **Q3400-RA**: Generazione XDR, per collegamenti a 800 Gbit/s. L'elevatissimo numero di porte mantiene a due livelli le fabric grandi.
- **Q3400-RD**: La variante citata nel progetto DGX GB300 SuperPOD. Non confermata nei documenti hardware del costruttore, va verificata prima di quotarla.

### Switch Ethernet

```netstack
models hpc-eth-switches
```

- **SN2700**: Switch a 100 Gbit/s di vecchia generazione. Da scegliere per installazioni piccole o esistenti.
- **SN3700**: Per collegamenti a 200 Gbit/s su NVIDIA Spectrum.
- **SN4600C**: Switch denso a 100 Gbit/s, più grande dello SN2700. Per fabric di storage o frontend.
- **SN4700**: Per collegamenti a 400 Gbit/s, con breakout a 200 e 100 Gbit/s.
- **SN5400**: Uno switch a 400 Gbit/s più denso per fabric più grandi.
- **SN5600**: Per collegamenti a 800 Gbit/s con breakout a 400 Gbit/s. Il leaf e lo spine di riferimento dei cluster AI NVIDIA Spectrum-X.
- **SN5610**: Stesse porte e stesse velocità dello SN5600, un modello affine. Le differenze rilevanti per la sede, come flusso d'aria e consumo, vanno verificate nei documenti del costruttore.
- **SN6600**: Ultima generazione, con cage previste per 1,6 Tbit/s. NetStack lo dimensiona con porte a 800 Gbit/s e inferiori. Per le fabric a due livelli più grandi.
- **S5232F-ON**: Switch Dell per collegamenti a 100 Gbit/s. Lo stesso switch usato nella modalità Ethernet di NetStack.
- **Z9264F-ON**: Switch Dell ad alta densità per collegamenti a 100 Gbit/s.
- **Z9332F-ON**: Switch Dell per collegamenti a 400 Gbit/s. Offre 100 Gbit/s tramite breakout ma nessuna modalità a 200 Gbit/s.
- **Z9432F-ON**: Switch Dell per collegamenti a 400 Gbit/s, con breakout a 200 e 100 Gbit/s. La generazione più recente dello Z9332F-ON.
- **Z9864F-ON**: Switch Dell per collegamenti a 800 Gbit/s, con breakout a 400 e 200 Gbit/s.
- **Z9964F-ON**: Switch Dell con cage previste per 1,6 Tbit/s. NetStack lo dimensiona con porte a 800 Gbit/s e inferiori.

## Quale scheda scegliere?

La scheda determina la velocità del collegamento del nodo e la tecnologia che può eseguire. Si controllano le modalità della scheda nelle specifiche complete, perché una scheda può offrire una sola velocità per cage o più velocità tramite breakout. Una scheda Broadcom funziona solo in Ethernet. Una scheda con due cage può alimentare due porte di switch. La scheda deve supportare la velocità della fabric, altrimenti NetStack lo segnala.

## Specifiche complete

Ogni scheda con le sue modalità. I valori degli switch sono nelle schede sopra.

```netstack
specs hpc-nics
```
