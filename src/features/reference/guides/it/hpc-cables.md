# Cavi e ottiche HPC

## In sintesi

Ogni collegamento di una fabric HPC è un cavo o una coppia di ottiche. I supporti sono quattro: rame passivo (DAC), rame attivo, cavo ottico attivo (AOC) e ottiche su fibra. La scelta giusta dipende dalla distanza e dalla velocità di lane della porta dello switch. Lane più veloci arrivano meno lontano su rame.

## Che cosa significano le sigle?

| Termine | Significato |
|---|---|
| DAC | Rame direct attach passivo. Il più economico e a consumo minimo. Portata più corta. |
| ACC | Cavo in rame attivo. Rame con un amplificatore di segnale a ciascuna estremità. Consuma più di un DAC. La tabella delle portate mostra fin dove arriva a ciascuna velocità di lane. |
| AOC | Active optical cable. Fibra con ottiche integrate. Leggero, una lunghezza fissa. |
| SR | Short reach, fibra multimodale. All'interno di una sala. |
| DR | Fibra monomodale parallela, una fibra per lane. Attraverso un'ampia sala. |
| FR | Fibra monomodale con più lunghezze d'onda su una coppia. Tra sale. |
| MPO | Connettore multifibra. Trasporta tutte le lane di un'ottica parallela. |
| LC | Piccolo connettore a due fibre, usato dalle ottiche FR. |
| QSFP28, QSFP56 | Cage a quattro lane. Utilizzate per porte a 100 e 200 Gbit/s. |
| QSFP-DD, QSFP112 | Cage per porte a 400 Gbit/s. |
| OSFP | Cage più grande per porte a 400 e 800 Gbit/s. Gli switch hanno spesso una cage twin-port che ospita due porte. |
| OSFP224 | Cage OSFP con lane da 200 Gbit/s, per porte a 800 Gbit/s e per gli switch da 1,6 Tbit/s. |
| Twin-port | Una cage con due porte. Uno switch con 32 cage di questo tipo offre 64 porte. |
| Breakout | Una porta suddivisa in più porte più lente, con un cavo splitter. |

## Qual è la capacità di una cage?

La capacità di una cage è il numero di lane per la velocità di una lane. Una cage con quattro lane da 25 Gbit/s trasporta 100 Gbit/s. Una cage con otto lane da 100 Gbit/s trasporta 800 Gbit/s. Le porte si contano per la dimensione dello switch, le cage per le ottiche: una cage twin-port è una cage ma due porte.

## Quanto arriva ciascun supporto?

NetStack ricava la portata dalla velocità di lane dello switch, cioè la lane nativa della cage. Un breakout mantiene la riga della lane nativa, quindi il valore è prudente.

```netstack
reach hpc
```

Per esempio, il rame passivo arriva a {{reach:hpc:dac:25}} m su una lane da 25 Gbit/s, ma solo a {{reach:hpc:dac:200}} m su una lane da 200 Gbit/s. Le ottiche su fibra arrivano a {{reach:hpc:optics:100}} m su una lane da 100 Gbit/s.

## Quale cavo per quale distanza?

| Distanza | Scelta |
|---|---|
| Stesso rack | Rame passivo (DAC) su porte da 100 a 400 Gbit/s. Su porte XDR a 800 Gbit/s rame attivo. |
| Rack adiacente | Rame attivo dove la tabella lo consente, altrimenti un AOC. |
| Stessa fila | AOC o ottiche short reach su fibra multimodale. |
| Stessa sala | Ottiche monomodali parallele (DR) con fibra MPO. |
| Tra sale | Ottiche monomodali a più lunghezze d'onda (FR) su fibra LC. |

## Quali regole applica NetStack?

Si sceglie il supporto per i collegamenti server-leaf e per quelli switch-switch, insieme alla distanza di ciascuno. NetStack conta poi i componenti e verifica la distanza.

- **Ottiche:** un transceiver a ciascuna estremità di ogni collegamento, lato switch e lato scheda. Sono due componenti diversi, perché le ottiche per switch e quelle per scheda hanno dissipatori diversi.
- **AOC:** nessun transceiver separato. Il cavo è la riga della distinta base (BOM), uno per collegamento.
- **DAC e rame attivo:** nessun transceiver. Una cage twin-port accoglie un cavo splitter, quindi i cavi in rame sono contati per cage sul lato switch.
- **Verifica della portata:** se la distanza inserita supera la portata del supporto a quella velocità di lane, il risultato mostra un avviso con la portata massima. I collegamenti da un server al suo leaf, e da un leaf verso l'alto, usano la velocità di lane del leaf. I collegamenti sopra quel livello, e quelli Dragonfly+ tra gruppi, usano la velocità di lane dello spine.
- **Valori non confermati:** alcune celle di portata non sono supportate da un documento del costruttore. Un risultato che ne dipende lo segnala.
- **Potenza:** cavi e ottiche attivi aumentano sensibilmente il consumo di uno switch rispetto al rame passivo. Questo non compare nella distinta base (BOM), quindi il budget di potenza va pianificato a parte.
- **Collegamenti globali Dragonfly+:** i collegamenti tra gruppi sono sempre ottiche.
