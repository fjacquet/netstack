# Guide du réseau Ethernet

## En bref

NetStack dimensionne un réseau leaf-spine. Chaque rack reçoit deux switchs leaf, de sorte que la panne d'un seul switch ne coupe jamais un serveur du réseau. Les switchs spine relient les leafs entre eux.

- **Leafs :** 2 leafs par rack.
- **Spines :** au moins 2 spines. Au-delà, davantage de spines dès que les leafs sont plus nombreux que les ports d'un spine. Avec le spine par défaut, un spine offre des ports pour {{eth:spinePorts}} leafs.
- **Administration :** un switch d'administration (OOB) par rack, davantage lorsque le rack demande plus de ports qu'un seul switch n'en offre.
- **Câbles :** comptés à partir des liens et non des ports, de sorte que la nomenclature (BOM) ne compte jamais deux fois.

### Leaf-spine ou three-tier ?

Le leaf-spine est le choix par défaut. Chaque leaf dispose de liens montants vers les spines, si bien que deux serveurs situés dans des racks différents sont toujours séparés du même nombre de sauts. Le nombre de liens montants par leaf est plafonné par ce que le modèle de leaf propose. L'extension est simple : on ajoute des racks, donc des leafs.

Le three-tier (accès, agrégation, cœur) convient à un campus ou à un datacenter qui possède déjà une couche d'agrégation. NetStack le dimensionne lorsque vous choisissez la topologie three-tier. Les switchs pouvant tenir chaque niveau sont listés dans les spécifications complètes.

### Que signifie le taux de sursouscription ?

Il compare la bande passante que les serveurs peuvent émettre à celle dont le leaf dispose vers les spines. Un ratio de 1:1 signifie qu'il n'y a aucun goulot d'étranglement. Un ratio de 4:1 signifie que les serveurs pourraient émettre quatre fois plus que ce que les liens montants peuvent écouler. Chaque résultat de NetStack affiche ce ratio, ce qui permet de juger si le design convient à la charge de travail.

## Quel modèle choisir ?

On choisit le leaf d'après le nombre de serveurs par rack et leur débit. On choisit le spine d'après le nombre de leafs et le débit des liens montants. Le switch d'administration est toujours le même.

### Switchs leaf

```netstack
models ethernet-leaf
```

- **S5248F-ON**: Le leaf top-of-rack standard pour un rack complet de serveurs en 25 Gbit/s. Point de départ recommandé.
- **S5224F-ON**: Pour les racks contenant environ moitié moins de serveurs. Même débit montant, coût et consommation plus faibles.
- **S5212F-ON**: Pour les petits racks ou les locaux de bord de réseau. Moitié moins large qu'un switch classique, deux se placent donc côte à côte.
- **S5296F-ON**: Pour les racks très denses. Un leaf de deux unités qui dessert deux fois plus de serveurs que le leaf standard.
- **Z9264F-ON**: Pour les serveurs raccordés en 100 Gbit/s. Tous les ports fonctionnent au même débit, la répartition entre serveurs et liens montants relève donc du design.

### Switchs spine

```netstack
models ethernet-spine
```

- **S5232F-ON**: Le spine pour les fabrics serveurs en 25 Gbit/s. Chaque port accueille un lien montant leaf en 100 Gbit/s.
- **Z9332F-ON**: Pour les fabrics plus grandes ou lorsque les leafs remontent en 400 Gbit/s. Il faut moins de spines.
- **Z9432F-ON**: Même rôle que le Z9332F-ON, issu de la génération Dell plus récente. À privilégier pour les nouveaux projets en 400 Gbit/s.

### Switch d'administration

```netstack
models ethernet-oob
```

- **S3248T-ON**: Un par rack. Il dessert les ports d'administration des serveurs (iDRAC et équivalents) ainsi que ceux des switchs, en cuivre standard.

## Câbles et optiques : quoi, quand

La position du leaf dans la rangée détermine le câble. NetStack demande la position du switch et la compare à la portée du cuivre.

- **Top of rack (ToR) :** le leaf se trouve dans le même rack que les serveurs. Un câble DAC (cuivre passif) court suffit et coûte le moins cher. Le cuivre porte jusqu'à {{reach:DAC:25}} m en 25 Gbit/s et {{reach:DAC:100}} m en 100 Gbit/s.
- **Middle of row (MoR) :** le leaf dessert les racks de part et d'autre. Les distances sont plus longues, le design nécessite donc souvent des câbles optiques actifs (AOC), valables jusqu'à {{reach:AOC:25}} m.
- **Bottom ou end of row (BoR) :** les serveurs sont à plusieurs racks de distance. On utilise des optiques sur fibre structurée, qui portent jusqu'à {{reach:fiber:25}} m.

Lorsque la distance dépasse la portée du cuivre, NetStack affiche un avertissement sur le résultat. Modifiez le type de câble ou la position du switch pour le lever.

Voir l'onglet Câbles et optiques Ethernet pour le glossaire et la règle exacte.

## Spécifications complètes

```netstack
specs ethernet-all
```
