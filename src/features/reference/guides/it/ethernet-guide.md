# Guida alla rete Ethernet

## In sintesi

NetStack dimensiona una rete leaf-spine. Ogni rack riceve due switch leaf, così il guasto di un singolo switch non isola mai un server. Gli switch spine collegano i leaf tra loro.

- **Leaf:** 2 leaf per rack.
- **Spine:** almeno 2 spine. Oltre a questo, tanti spine quanti ne servono perché ogni leaf abbia una porta su ciascuno. Con lo spine predefinito, uno spine offre porte per {{eth:spinePorts}} leaf.
- **Gestione:** uno switch di gestione (OOB) per rack, di più quando il rack richiede più porte di quante ne offra uno switch.
- **Cavi:** conteggiati dai collegamenti e non dalle porte, così la distinta base (BOM) non conta mai due volte.

### Leaf-spine o three-tier?

Il leaf-spine è la scelta predefinita. Ogni leaf ha uplink verso gli spine, per cui due server in rack diversi sono sempre separati dallo stesso numero di hop. Il numero di uplink per leaf è limitato da ciò che il modello di leaf offre. L'espansione è semplice: si aggiungono rack, quindi leaf.

Il three-tier (accesso, aggregazione, core) si adatta a un campus o a un data center che dispone già di un livello di aggregazione. NetStack lo dimensiona quando si sceglie la topologia three-tier. Gli switch adatti a ciascun livello sono elencati nelle specifiche complete.

### Che cosa significa oversubscription?

Confronta la banda che i server possono inviare con la banda di cui il leaf dispone verso gli spine. Un rapporto di 1:1 significa nessun collo di bottiglia. Un rapporto di 4:1 significa che i server potrebbero inviare quattro volte più di quanto gli uplink possano trasportare. Ogni risultato in NetStack mostra questo rapporto, così si può valutare se il progetto è adatto al carico di lavoro.

## Quale modello scegliere?

Il leaf si sceglie in base al numero di server per rack e alla loro velocità. Lo spine si sceglie in base al numero di leaf e alla velocità degli uplink. Lo switch di gestione è sempre lo stesso.

### Switch leaf

```netstack
models ethernet-leaf
```

- **S5248F-ON**: Il leaf top-of-rack standard per un rack pieno di server a 25 Gbit/s. Da qui si parte.
- **S5224F-ON**: Per rack con circa la metà dei server. Stessa velocità di uplink, costo e consumo inferiori.
- **S5212F-ON**: Per rack piccoli o locali periferici. Largo la metà di uno switch normale, quindi due si affiancano.
- **S5296F-ON**: Per rack molto densi. Un leaf da due unità che serve il doppio dei server del leaf standard.
- **Z9264F-ON**: Per server collegati a 100 Gbit/s. Tutte le porte funzionano alla stessa velocità, quindi la ripartizione tra server e uplink è una scelta progettuale.

### Switch spine

```netstack
models ethernet-spine
```

- **S5232F-ON**: Lo spine per fabric di server a 25 Gbit/s. Ogni porta accoglie un uplink leaf a 100 Gbit/s.
- **Z9332F-ON**: Per fabric più grandi o quando i leaf hanno uplink a 400 Gbit/s. Servono meno spine.
- **Z9432F-ON**: Stesso ruolo dello Z9332F-ON, dalla generazione Dell più recente. Da scegliere per i nuovi progetti a 400 Gbit/s.

### Switch di gestione

```netstack
models ethernet-oob
```

- **S3248T-ON**: Uno per rack. Serve le porte di gestione dei server (iDRAC e simili) e quelle degli switch, su semplice rame.

## Cavi e ottiche: che cosa, quando

La posizione del leaf nella fila determina il cavo. NetStack chiede la posizione dello switch e la confronta con la portata del rame.

- **Top of rack (ToR):** il leaf è nello stesso rack dei server. Basta un breve cavo in rame passivo (DAC), che è anche il più economico. Il rame arriva a {{reach:DAC:25}} m a 25 Gbit/s e a {{reach:DAC:100}} m a 100 Gbit/s.
- **Middle of row (MoR):** il leaf serve i rack su entrambi i lati. Le tratte sono più lunghe, quindi il progetto richiede spesso cavi ottici attivi (AOC), validi fino a {{reach:AOC:25}} m.
- **Bottom o end of row (BoR):** i server sono a diversi rack di distanza. Si usano ottiche su fibra strutturata, che arriva fino a {{reach:fiber:25}} m.

Quando la distanza supera la portata del rame, NetStack mostra un avviso sul risultato. Cambiate il tipo di cavo o la posizione dello switch per eliminarlo.

Si veda la scheda Cavi e ottiche Ethernet per il glossario e la regola esatta.

## Specifiche complete

```netstack
specs ethernet-all
```
