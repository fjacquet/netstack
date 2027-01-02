# Guida Fibre Channel

## In sintesi

Una SAN Fibre Channel trasporta il traffico di storage tra server e array. NetStack progetta due fabric indipendenti, A e B. Ogni server è collegato a entrambe, come ogni array di storage. Se un'intera fabric si guasta, l'altra mantiene ogni server collegato al proprio storage.

### Switch o director?

Uno switch è un apparato fisso, alto una o due unità. Un director è uno chassis con slot, in cui si aggiungono blade man mano che la SAN cresce. Si sceglie uno switch per SAN piccole e medie. Si sceglie un director quando servono molte porte in un unico punto, o quando si vuole aggiungere capacità senza nuovi apparati e cablaggio.

### Che cos'è una licenza POD?

Gli switch fissi vengono forniti con un insieme base di porte abilitate. Se ne sbloccano altre a gradini, chiamati POD, acquistando una licenza per ciascun gradino. Le porte base sono quelle disponibili dal primo giorno. Le porte totali sono le porte fisiche dell'apparato. Si pagano solo i POD di cui il progetto ha bisogno. I director non usano POD, sono licenziati per blade.

### Che cos'è un ISL?

Un inter-switch link (ISL) collega due switch della stessa fabric. Quando uno switch non basta per tutti i dispositivi, NetStack aggiunge switch e ISL. Ogni ISL occupa una porta a entrambe le estremità, quindi una fabric con più switch riserva porte a questo scopo. NetStack dimensiona gli ISL in base al numero di porte host, in modo che non più di {{fc:fanInMax}} host condividano un ISL. Una fabric con più switch ottiene almeno un ISL per switch: gli switch formano un anello che resiste alla perdita di un collegamento. Una fabric con un solo switch non ne ha.

Separatamente, NetStack segnala quando una fabric ha più di {{fc:fanInMax}} porte host per ogni porta di storage, perché allora le porte di storage diventano il collo di bottiglia. La soluzione è aggiungere porte di storage, non ISL.

## Quale modello scegliere?

Si sceglie la generazione in base alla velocità supportata da server e array. Poi si sceglie uno switch o un director in base al numero di porte.

### Switch fissi

```netstack
models fc-switches
```

- **G710**: Lo switch di ingresso. Adatto a una SAN piccola o a un laboratorio. Poche porte base, se ne sbloccano altre secondo necessità.
- **G720**: La scelta abituale per una SAN di media dimensione. Un'unità di altezza, con margine di crescita tramite POD.
- **G730**: Uno switch denso da due unità per una SAN grande senza director.
- **G820**: La generazione più recente, alla velocità più alta. Da scegliere per i nuovi progetti che richiedono margine.
- **7850**: Non serve per server e storage. Estende una SAN tra sedi su una rete IP, per la replica.

### Director

```netstack
models fc-directors
```

- **X7-4**: Un director compatto per una SAN grande sulla generazione attuale.
- **X7-8**: Lo chassis più grande della generazione attuale, per il core di una SAN.
- **X8-4**: Un director compatto della generazione più recente.
- **X8-8**: Lo chassis più grande della generazione più recente, per i core SAN più grandi.

## Cavi e ottiche: che cosa, quando

Il Fibre Channel usa sempre fibra duplex con connettori LC. Non esistono connettori multifibra né breakout lato SAN.

- **Dentro la sala:** ottiche short-wave su fibra multimodale, fino a {{reach:fc:FC-64G-SW-SFP+}} su fibra OM4 per un'ottica a 64 Gbit/s. Le altre velocità differiscono, si veda la scheda Ottiche FC.
- **Tratte più lunghe:** ottiche long-wave su fibra monomodale.
- **Tra sedi:** ottiche extended long-wave. NetStack non le sceglie in automatico. Vanno quotate a parte per i collegamenti tra sedi.

Si veda la scheda Ottiche FC per il glossario e la regola esatta.

## Specifiche complete

```netstack
specs fc-all
```
