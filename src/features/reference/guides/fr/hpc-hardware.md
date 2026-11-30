# Matériel HPC

## En bref

Un cluster HPC ou IA comporte une fabric qui relie les nœuds de calcul, et souvent une seconde pour le stockage. Chaque fabric utilise un seul débit de lien, de la carte réseau du serveur jusqu'au switch du niveau supérieur. NetStack vérifie que la carte, le switch leaf et le switch spine supportent ce débit, et que les switchs correspondent à la technologie choisie.

- **Technologie :** InfiniBand ou Ethernet. Une fabric utilise l'une ou l'autre, jamais les deux.
- **Débit de lien :** 100, 200, 400 ou 800 Gbit/s. Un port de switch plus rapide que le lien peut être scindé (breakout) pour le desservir.
- **Au-delà de 800 Gbit/s :** certains switchs possèdent des cages prévues pour 1,6 Tbit/s. Aucune carte réseau n'exploite un lien aussi rapide : NetStack dimensionne donc ces switchs avec des ports de 800 Gbit/s ou moins.
- **Réseau d'administration :** le réseau frontend et d'administration est dimensionné séparément, sous forme de leaf-spine Ethernet.

## InfiniBand ou Ethernet ?

On choisit d'abord la technologie. Elle détermine les switchs et les cartes réseau possibles.

| | InfiniBand | Ethernet |
|---|---|---|
| Usage typique | Fabric de calcul dédiée à l'entraînement et aux simulations étroitement couplées | Fabrics de stockage, inférence et clusters IA bâtis sur un standard Ethernet |
| Switchs | Gamme NVIDIA Quantum | Gamme NVIDIA Spectrum et Dell PowerSwitch |
| Cartes réseau | NVIDIA ConnectX et BlueField | NVIDIA ConnectX et BlueField, et Broadcom |
| Administration | Un subnet manager tourne sur le switch, ou sur une paire d'appliances UFM | Chaque switch est administré individuellement |

Les fabrics de calcul rail-optimized fonctionnent avec les deux technologies. Le Dragonfly+ est réservé à InfiniBand.

### Quelles sont les générations InfiniBand ?

Chaque génération double le débit d'une lane, et donc celui d'un port.

| Génération | Débit du port | Débit de lane |
|---|---|---|
| EDR | 100 Gbit/s | 25 Gbit/s |
| HDR | 200 Gbit/s | 50 Gbit/s |
| NDR | 400 Gbit/s | 100 Gbit/s |
| XDR | 800 Gbit/s | 200 Gbit/s |

Le débit de lane compte car il fixe la portée du cuivre et de la fibre. La page des câbles donne les valeurs.

### Quand l'appliance UFM est-elle nécessaire ?

Une fabric InfiniBand a besoin d'un subnet manager. Certains switchs en embarquent un, jusqu'à une limite de nœuds. NetStack ajoute une paire d'appliances UFM lorsque la fabric à sa taille cible dépasse cette limite, lorsque vous l'imposez, ou lorsque le modèle de leaf n'a pas de manager interne, ce qui est le cas des variantes à administration externe et des switchs XDR.

## Quel switch choisir ?

On choisit le switch d'après le débit de lien recherché et la taille de la fabric. Le radix (nombre de ports par switch) détermine jusqu'où une fabric peut croître avant d'exiger un niveau supplémentaire : une fabric à deux niveaux accueille environ quatre fois plus de serveurs lorsque le radix double.

### Switchs InfiniBand

```netstack
models hpc-ib-switches
```

- **SB7800**: Génération EDR, pour les liens 100 Gbit/s. Ancien, mais encore présent dans les clusters existants. À choisir pour étendre ou compléter une fabric EDR installée.
- **QM8700**: Génération HDR, pour les liens 200 Gbit/s. Le subnet manager tourne dans le switch. Choix courant pour les clusters HDR.
- **QM8790**: Même matériel que le QM8700 mais administré de l'extérieur : une appliance UFM fait donc partie du design.
- **QM9700**: Génération NDR, pour les liens 400 Gbit/s. Le leaf et le spine habituels des clusters InfiniBand actuels. Peut aussi fonctionner en liens 200 Gbit/s.
- **QM9790**: Identique au QM9700 mais administré de l'extérieur. À choisir lorsque UFM pilote de toute façon la fabric.
- **Q3400-RA**: Génération XDR, pour les liens 800 Gbit/s. Son très grand nombre de ports permet de garder les grandes fabrics à deux niveaux.
- **Q3400-RD**: La variante citée dans le design DGX GB300 SuperPOD. Non confirmée dans les documents matériels du constructeur : vérifiez-la avant de la chiffrer.

### Switchs Ethernet

```netstack
models hpc-eth-switches
```

- **SN2700**: Switch 100 Gbit/s historique. À choisir pour les petits projets ou les existants.
- **SN3700**: Pour les liens 200 Gbit/s sur NVIDIA Spectrum.
- **SN4600C**: Switch 100 Gbit/s dense, plus grand que le SN2700. Pour les fabrics de stockage ou frontend.
- **SN4700**: Pour les liens 400 Gbit/s, avec breakout vers 200 et 100 Gbit/s.
- **SN5400**: Un switch 400 Gbit/s plus dense pour les fabrics plus grandes.
- **SN5600**: Pour les liens 800 Gbit/s avec breakout vers 400 Gbit/s. Le leaf et le spine de référence des clusters IA NVIDIA Spectrum-X.
- **SN5610**: Mêmes ports et mêmes débits que le SN5600, un modèle voisin. Consultez les documents du constructeur pour les différences qui comptent sur votre site, comme le flux d'air et la consommation.
- **SN6600**: Dernière génération, avec des cages prévues pour 1,6 Tbit/s. NetStack le dimensionne avec des ports de 800 Gbit/s ou moins. Pour les plus grandes fabrics à deux niveaux.
- **S5232F-ON**: Switch Dell pour les liens 100 Gbit/s. Le même switch que celui du mode Ethernet de NetStack.
- **Z9264F-ON**: Switch Dell haute densité pour les liens 100 Gbit/s.
- **Z9332F-ON**: Switch Dell pour les liens 400 Gbit/s. Il propose du 100 Gbit/s par breakout mais pas de mode 200 Gbit/s.
- **Z9432F-ON**: Switch Dell pour les liens 400 Gbit/s, avec breakout vers 200 et 100 Gbit/s. La génération plus récente du Z9332F-ON.
- **Z9864F-ON**: Switch Dell pour les liens 800 Gbit/s, avec breakout vers 400 et 200 Gbit/s.
- **Z9964F-ON**: Switch Dell avec des cages prévues pour 1,6 Tbit/s. NetStack le dimensionne avec des ports de 800 Gbit/s ou moins.

## Quelle carte réseau choisir ?

La carte détermine le débit du lien du nœud et la technologie qu'elle peut exécuter. Consultez les modes de la carte dans les spécifications complètes : une carte peut offrir un seul débit par cage, ou plusieurs par breakout. Une carte Broadcom fonctionne uniquement en Ethernet. Une carte à deux cages peut alimenter deux ports de switch. La carte doit supporter le débit de la fabric, sinon NetStack le signale.

## Spécifications complètes

Chaque carte réseau et ses modes. Les valeurs des switchs figurent dans les cartes ci-dessus.

```netstack
specs hpc-nics
```
