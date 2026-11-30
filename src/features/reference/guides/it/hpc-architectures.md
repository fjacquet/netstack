# Architetture di fabric HPC

## In sintesi

NetStack dimensiona ogni fabric (calcolo e, in via opzionale, storage) per un numero obiettivo di nodi. Conta switch e cavi per i nodi già installati, per i nodi dell'offerta e per l'obiettivo. La differenza è ciò che si ordina ora.

| Architettura | Da usare quando |
|---|---|
| Fat-tree | Uso generale, qualsiasi tecnologia, la scelta predefinita |
| Multi-plane | Si vogliono più copie indipendenti della fabric per resilienza o banda |
| Rail-optimized | Nodi GPU le cui schede servono ciascuna un rail, come nei progetti NVIDIA SuperPOD |
| Rail-optimized con livello core | Una fabric rail-optimized troppo grande per due livelli |
| Dragonfly+ | Una fabric di calcolo InfiniBand molto grande in cui un terzo livello costerebbe troppo |

## Fat-tree

Il fat-tree è il progetto di uso generale. I server si collegano agli switch leaf. Ogni leaf ha collegamenti verso gli switch spine, così ogni leaf raggiunge ogni spine. La capacità cresce aggiungendo leaf e, più avanti, spine.

- **Ripartizione del leaf:** ogni leaf divide le sue porte in porte server (down) e uplink (up) in base al rapporto di blocco scelto. Le porte down sono arrotondate a cage intere, così i due gruppi non condividono mai una cage twin-port. Un rapporto di 1:1 dà circa tanti uplink quante porte server.
- **Oversubscription:** ogni risultato mostra il rapporto down su up. 1:1 non ha colli di bottiglia; un rapporto più alto fa risparmiare switch a scapito della banda quando tutti i server trasmettono insieme.
- **Due livelli:** usato finché la fabric sta in un solo livello di spine. Il numero di collegamenti server non deve superare il radix dello spine per le porte down del leaf.
- **Tre livelli:** oltre, i leaf sono raggruppati in pod di mezzo radix di spine di leaf. Ogni pod ha switch di aggregazione, un insieme per ogni uplink del leaf, e gli spine stanno sopra. Questo vale fino al radix dello spine per metà del radix dello spine per le porte down del leaf.
- **Oltre tre livelli:** NetStack non lo dimensiona e segnala che la capacità della fabric è superata. Si sceglie uno switch con radix più alto, o una velocità di collegamento superiore.
- **Numero di spine:** gli spine devono terminare ogni uplink dei leaf, e ogni leaf deve avere lo stesso numero di collegamenti verso ogni spine. NetStack prende il numero più piccolo che soddisfa entrambe le condizioni, e una fabric a due livelli ne ha sempre almeno 2. Quando l'arrotondamento supera ciò che le sole porte richiedono, il risultato lo segnala.
- **Crescita a fasi:** la politica degli spine determina che cosa si ordina per primo. Con la politica day-one, tutti gli spine sono acquistati subito e non serve ricablare. Con la politica pro-rata, gli spine crescono con i leaf, il che costa meno all'inizio ma richiede ricablaggio in seguito, e il risultato avvisa.
- **Gestione InfiniBand:** una coppia di appliance UFM viene aggiunta quando la fabric obiettivo supera il subnet manager interno del leaf.

**Quando usarlo:** per impostazione predefinita. È il più semplice da cablare e da estendere.

## Fabric multi-plane

Un plane è un fat-tree completo e separato. Con più plane, ogni collegamento di scheda di un nodo va a un plane, così il nodo raggiunge la fabric attraverso più reti indipendenti.

- **Ripartizione:** il numero di collegamenti per nodo deve dividersi esattamente per il numero di plane. In caso contrario NetStack lo segnala e non dimensiona la fabric.
- **Conteggio:** ogni plane è dimensionato per la sua quota di collegamenti. I totali di switch e cavi sono quelli di un plane per il numero di plane.
- **I plane si scelgono da un breve elenco** nel modulo di inserimento.

**Quando usarlo:** quando un nodo ha più collegamenti di scheda e si vuole ogni gruppo di collegamenti sulla propria rete. Un guasto o una congestione in un plane non tocca gli altri. I progetti a due plane sono il layout raccomandato per i cluster AI NVIDIA Spectrum-X.

## Fabric di calcolo rail-optimized

In un progetto rail-optimized, ogni scheda di un nodo è un rail. Tutti i nodi di un gruppo collegano la prima scheda allo stesso insieme di leaf, la seconda scheda all'insieme successivo, e così via. Il traffico tra GPU dello stesso rail attraversa un solo leaf, un hop, che è il comportamento delle operazioni collettive sui cluster GPU.

- **Ambito:** solo fabric di calcolo. Una fabric di storage ignora l'impostazione rail. Funziona con InfiniBand ed Ethernet.
- **Scalable unit (SU):** un gruppo di nodi cablati insieme. Si inserisce il numero di nodi per SU.
- **Insiemi di leaf:** ogni rail ha i propri leaf. Se una SU rientra nelle porte down di un leaf, più SU possono condividere un leaf, fino al limite impostato. Altrimenti una SU si distribuisce su più leaf per rail.
- **Numero di leaf:** per plane, il numero di rail moltiplicato per i leaf per rail di ogni gruppo di SU, per ogni gruppo avviato. Una SU parzialmente riempita richiede comunque il suo insieme completo di leaf, e il risultato indica quanti posti nodo restano liberi.
- **Rail per plane:** i collegamenti per nodo divisi per i plane.
- **Due livelli:** usato quando i leaf di un plane non superano il radix dello spine. Gli spine seguono le stesse regole del fat-tree. Impostare una dimensione di pod impone tre livelli, si veda il livello core più avanti.
- **Non combinabile con Dragonfly+:** se sono impostati entrambi, si usa il rail.

**Quando usarlo:** per nodi GPU con più schede, quando l'applicazione è pensata per i rail, come lo sono i progetti NVIDIA SuperPOD. Per server generici con una sola scheda, si usa un fat-tree semplice.

### Preset SuperPOD

I preset compilano i campi della fabric nel modulo di inserimento con il layout di un progetto di riferimento NVIDIA: tecnologia, scheda, schede per nodo, velocità di collegamento, modelli di switch, plane, rapporto di blocco, supporto di cavo nodo-leaf e impostazioni dei rail. Non modificano mai il numero di nodi, le fasi o i rack.

- **DGX H100 e B200 SuperPOD:** il classico SuperPOD InfiniBand con un rail per scheda.
- **DGX GB200 SuperPOD:** un SuperPOD che usa il livello core descritto più avanti.
- **DGX GB300 SuperPOD:** il SuperPOD di generazione XDR, sullo switch indicato dal progetto di riferimento.
- **NVL72 GB300 Spectrum-X:** un progetto Ethernet a due plane.

**Quando usarli:** come punto di partenza per un'offerta che segue un progetto NVIDIA. Ogni campo va poi verificato: modelli e distanze devono essere confermati.

```netstack
specs hpc-rail-presets
```

## Rail-optimized con livello core

Quando un plane rail-optimized ha più leaf di un radix di spine, o quando il progetto imposta una dimensione di pod, NetStack costruisce tre livelli. I leaf sono raggruppati in pod, ogni pod ha i propri switch spine e un livello core collega i pod.

- **Pod:** con una dimensione di pod predefinita, un pod segue un gruppo di rail. Senza, un pod mescola i rail e contiene mezzo radix di spine di leaf.
- **Spine di pod e core:** gli spine di pod dividono equamente gli uplink dei leaf, e gli switch core sono contati dagli uplink di tutti i pod, per gruppi.
- **Limite:** un progetto non può avere più pod del radix dello spine. Oltre, NetStack segnala il limite di pod e non dimensiona. Si usa uno switch con radix più alto.

**Quando usarlo:** per un grande cluster in stile SuperPOD con molte scalable unit, dove un insieme piatto di spine non basta più.

## Dragonfly+

Una fabric Dragonfly+ è costruita da gruppi. All'interno di un gruppo, leaf e spine formano un fat-tree a due livelli. Le porte spine non usate verso i leaf del gruppo sono porte globali, e collegano i gruppi tra loro. Ogni coppia di gruppi ottiene lo stesso numero di collegamenti.

- **Ambito:** solo fabric di calcolo InfiniBand. Ignorato su Ethernet e sulle fabric di storage.
- **Forma del gruppo:** gli spine per gruppo sono per impostazione predefinita gli uplink di un leaf, e i leaf per gruppo il numero che riempie mezzo radix di spine. Si possono impostare entrambi.
- **Gruppi:** tanti gruppi quanti ne richiedono i leaf. Le porte globali di un gruppo sono le porte spine rimaste. Una fabric può avere al massimo un gruppo in più delle porte globali di un gruppo.
- **Limite di gruppi:** se l'obiettivo richiede più gruppi, NetStack segnala il limite e non dimensiona. Si modifica la forma del gruppo o lo switch.
- **Un solo gruppo:** con un unico gruppo non ci sono collegamenti globali, e il risultato nota che basterebbe un fat-tree.
- **Cavi:** i collegamenti tra gruppi sono sempre ottiche.

**Quando usarlo:** per una fabric InfiniBand molto grande, quando un terzo livello di switch costerebbe troppo o non si può realizzare. In cambio, la banda tra due gruppi è limitata ai loro collegamenti diretti: va usato per carichi che mantengono la maggior parte del traffico dentro un gruppo, e il supporto del routing va verificato con il costruttore.

## Quale architettura scegliere?

1. Si parte da un fat-tree alla velocità di collegamento che le schede supportano.
2. Se i nodi sono server GPU con una scheda per GPU e l'applicazione usa i rail, si passa al rail-optimized, o si parte dal preset corrispondente.
3. Se servono reti indipendenti per la resilienza, si aggiungono plane.
4. Se la fabric è troppo grande per due livelli ed è InfiniBand, si confrontano un fat-tree a tre livelli, una fabric rail-optimized con livello core e il Dragonfly+. La distinta base (BOM) mostra le quantità di switch e cavi di ciascuno.
