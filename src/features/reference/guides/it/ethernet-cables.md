# Cavi e ottiche Ethernet

## In sintesi

Un collegamento tra due switch, o tra un server e il suo leaf, richiede un cavo o una coppia di ottiche. Tre famiglie coprono quasi ogni caso: rame (DAC), cavo ottico attivo (AOC) e ottiche su fibra. La scelta giusta dipende da distanza e velocità.

## Che cosa significano le sigle?

Il nome di un'ottica si legge da sinistra a destra: la velocità, poi il tipo di luce, poi il numero di lane.

| Termine | Significato |
|---|---|
| SR | Short reach. Laser su fibra multimodale. Usata all'interno di una sala. |
| LR | Long reach. Laser su fibra monomodale. Usata tra edifici. |
| SR4 | Short reach a quattro lane. Quattro fibre trasportano i dati in ciascuna direzione. |
| DR4 | Quattro lane su fibra monomodale, una fibra per lane. Distanza media. |
| FR4 | Quattro lunghezze d'onda su una coppia di fibre monomodali. Distanza media. |
| LR4 | Quattro lunghezze d'onda su una coppia di fibre monomodali. Lunga distanza. |
| SWL | Short-wave laser, il nome Fibre Channel delle ottiche multimodali. |
| LWL | Long-wave laser, il nome Fibre Channel delle ottiche monomodali. |
| ELWL | Extended long-wave laser. Monomodale, per le tratte più lunghe. |
| OM3, OM4, OM5 | Classi di fibra multimodale. Un numero più alto arriva più lontano. OM4 è la scelta abituale. |
| OS2 | La classe della fibra monomodale. Necessaria per ogni ottica long reach. |
| LC | Piccolo connettore a due fibre. Una fibra trasmette, una riceve. |
| MPO | Connettore multifibra. Trasporta tutte le lane di un'ottica parallela come la SR4. |
| DAC | Direct attach copper. Un cavo con i connettori integrati. Il più economico, il più corto. |
| AOC | Active optical cable. Fibra con ottiche integrate. Leggero e flessibile, una lunghezza fissa. |

## Quando usare rame, AOC o ottiche?

| Scelta | Punto di forza | Da usare quando |
|---|---|---|
| DAC | Il più economico, consumo e latenza minimi | Il server e il suo leaf sono nello stesso rack. |
| AOC | Nessuna ottica separata da acquistare, cavo leggero | Il leaf è a qualche rack di distanza. |
| Ottiche su fibra | Portata massima, infrastruttura in fibra riutilizzabile | Tratte attraverso la sala o tra file. |

## Quale regola applica NetStack?

NetStack determina il componente dalla distanza e dalla velocità del collegamento. Le quantità nella distinta base (BOM) non cambiano.

- **DAC selezionato:** rame passivo finché la distanza rientra in {{reach:DAC:25}} m a 25 Gbit/s, o in {{reach:DAC:100}} m a 100 Gbit/s. Oltre, la riga indica che la distanza supera la portata del rame.
- **AOC selezionato:** un cavo ottico attivo fino alla sua portata. Oltre, la riga lo segnala.
- **Fibra selezionata:** ottiche multimodali su OM4 per le tratte corte, ottiche monomodali su OS2 per quelle lunghe. A 25 Gbit/s sono ottiche SR e LR con connettori LC. A 100 Gbit/s sono SR4 con MPO e LR4 con LC.
- **Tra leaf in coppia:** un breve cavo in rame passivo.
- **Rete di gestione:** cavo di rete in rame.

## Portate nel catalogo

```netstack
reach ethernet
```

La tabella mostra il limite per tipo di cavo e velocità del collegamento. La portata della fibra è quella del monomodale, che è l'opzione più lunga.
