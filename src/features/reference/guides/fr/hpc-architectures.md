# Architectures de fabric HPC

## En bref

NetStack dimensionne chaque fabric (calcul et, en option, stockage) pour un nombre cible de nœuds. Il compte les switchs et les câbles aux nœuds déjà déployés, aux nœuds de l'offre et à la cible. La différence correspond à ce que vous commandez maintenant.

| Architecture | À utiliser quand |
|---|---|
| Fat-tree | Usage général, toute technologie, le choix par défaut |
| Multi-plane | Vous voulez plusieurs copies indépendantes de la fabric, pour la résilience ou la bande passante |
| Rail-optimized | Nœuds GPU dont chaque carte réseau dessert un rail, comme dans les designs NVIDIA SuperPOD |
| Rail-optimized avec niveau core | Une fabric rail-optimized trop grande pour deux niveaux |
| Dragonfly+ | Une très grande fabric de calcul InfiniBand où un troisième niveau coûterait trop cher |

## Fat-tree

Le fat-tree est le design généraliste. Les serveurs se raccordent aux switchs leaf. Chaque leaf a des liens montants vers les switchs spine, de sorte que chaque leaf atteint chaque spine. La capacité croît en ajoutant des leafs, puis des spines.

- **Répartition du leaf :** chaque leaf répartit ses ports entre ports serveurs (down) et liens montants (up) selon le ratio de blocage choisi. Les ports down sont arrondis à des cages entières, si bien que les deux groupes ne partagent jamais une cage twin-port. Un ratio de 1:1 donne à peu près autant de liens montants que de ports serveurs.
- **Sursouscription :** chaque résultat affiche le ratio down sur up. Le 1:1 n'a aucun goulot d'étranglement ; un ratio plus élevé économise des switchs au prix d'une bande passante moindre lorsque tous les serveurs émettent en même temps.
- **Deux niveaux :** utilisé tant que la fabric tient dans un seul niveau de spines. Le nombre de liens serveurs ne doit pas dépasser le radix du spine multiplié par les ports down du leaf.
- **Trois niveaux :** au-delà, les leafs sont regroupés en pods d'un demi-radix de spine de leafs. Chaque pod possède des switchs d'agrégation, un jeu par lien montant de leaf, et les spines se placent au-dessus. Cela tient jusqu'au radix du spine multiplié par la moitié du radix du spine, multiplié par les ports down du leaf.
- **Au-delà de trois niveaux :** NetStack ne le dimensionne pas et signale que la capacité de la fabric est dépassée. Choisissez un switch à radix plus élevé, ou un débit de lien supérieur.
- **Nombre de spines :** les spines doivent terminer chaque lien montant de leaf, et chaque leaf doit avoir le même nombre de liens vers chaque spine. NetStack retient le plus petit nombre qui satisfait les deux conditions ; une fabric à deux niveaux en compte toujours au moins 2. Lorsque cet arrondi dépasse ce que les seuls ports exigent, le résultat le signale.
- **Croissance par phases :** la politique de spines détermine ce que vous commandez en premier. Avec la politique day-one, tous les spines sont achetés d'emblée et aucun recâblage n'est nécessaire. Avec la politique pro-rata, les spines croissent avec les leafs, ce qui coûte moins cher au départ mais impose un recâblage ultérieur, et le résultat vous en avertit.
- **Administration InfiniBand :** une paire d'appliances UFM est ajoutée lorsque la fabric cible dépasse le subnet manager interne du leaf.

**Quand l'utiliser :** par défaut. C'est le plus simple à câbler et à étendre.

## Fabrics multi-plane

Un plane est un fat-tree complet et distinct. Avec plusieurs planes, chaque lien de carte réseau d'un nœud va vers un plane, de sorte que le nœud accède à la fabric par plusieurs réseaux indépendants.

- **Répartition :** le nombre de liens par nœud doit se diviser exactement par le nombre de planes. Sinon, NetStack le signale et ne dimensionne pas la fabric.
- **Décompte :** chaque plane est dimensionné pour sa part des liens. Les totaux de switchs et de câbles sont ceux d'un plane multipliés par le nombre de planes.
- **Les planes se choisissent dans une courte liste** du formulaire de saisie.

**Quand l'utiliser :** lorsqu'un nœud dispose de plusieurs liens de cartes réseau et que vous voulez chaque groupe de liens sur son propre réseau. Une panne ou une congestion dans un plane n'affecte pas les autres. Les designs à deux planes sont la configuration recommandée pour les clusters IA NVIDIA Spectrum-X.

## Fabrics de calcul rail-optimized

Dans un design rail-optimized, chaque carte réseau d'un nœud constitue un rail. Tous les nœuds d'un groupe raccordent leur première carte au même jeu de leafs, leur deuxième carte au jeu suivant, et ainsi de suite. Le trafic entre GPU d'un même rail traverse un seul leaf, un saut, ce qui correspond au comportement des opérations collectives sur les clusters GPU.

- **Périmètre :** fabrics de calcul uniquement. Une fabric de stockage ignore le réglage rail. Fonctionne avec InfiniBand et Ethernet.
- **Scalable unit (SU) :** un groupe de nœuds câblés ensemble. Vous saisissez le nombre de nœuds par SU.
- **Jeux de leafs :** chaque rail possède ses propres leafs. Si une SU tient dans les ports down d'un leaf, plusieurs SU peuvent partager un leaf, dans la limite que vous fixez. Sinon, une SU se répartit sur plusieurs leafs par rail.
- **Nombre de leafs :** par plane, les rails multipliés par les leafs par rail pour chaque groupe de SU, pour chaque groupe entamé. Une SU partiellement remplie a quand même besoin de son jeu complet de leafs, et le résultat indique combien d'emplacements de nœuds restent libres.
- **Rails par plane :** les liens par nœud divisés par les planes.
- **Deux niveaux :** utilisé lorsque les leafs d'un plane ne dépassent pas le radix du spine. Les spines suivent les mêmes règles que le fat-tree. Définir une taille de pod impose trois niveaux, voir le niveau core ci-dessous.
- **Non combiné avec Dragonfly+ :** si les deux sont définis, c'est le rail qui est retenu.

**Quand l'utiliser :** pour des nœuds GPU à plusieurs cartes réseau, lorsque l'application est conçue pour les rails, comme le sont les designs NVIDIA SuperPOD. Pour des serveurs généralistes à une seule carte, utilisez un fat-tree simple.

### Préréglages SuperPOD

Les préréglages remplissent les champs de fabric du formulaire de saisie avec la configuration d'un design de référence NVIDIA : technologie, carte réseau, cartes par nœud, débit de lien, modèles de switchs, planes, ratio de blocage, support de câble nœud-leaf et réglages de rail. Ils ne modifient jamais le nombre de nœuds, les phases ni les racks.

- **DGX H100 et B200 SuperPOD :** le SuperPOD InfiniBand classique avec un rail par carte réseau.
- **DGX GB200 SuperPOD :** un SuperPOD qui utilise le niveau core décrit ci-dessous.
- **DGX GB300 SuperPOD :** le SuperPOD de génération XDR, sur le switch que nomme le design de référence.
- **NVL72 GB300 Spectrum-X :** un design Ethernet à deux planes.

**Quand les utiliser :** comme point de départ d'une offre qui suit un design NVIDIA. Vérifiez ensuite chaque champ : les modèles et les distances sont à confirmer de votre côté.

```netstack
specs hpc-rail-presets
```

## Rail-optimized avec niveau core

Lorsqu'un plane rail-optimized compte plus de leafs qu'un radix de spine, ou lorsque le design fixe une taille de pod, NetStack construit trois niveaux. Les leafs sont regroupés en pods, chaque pod possède ses propres switchs spine, et un niveau core relie les pods.

- **Pods :** avec une taille de pod prédéfinie, un pod suit un groupe de rails. Sans elle, un pod mélange les rails et contient un demi-radix de spine de leafs.
- **Spines de pod et core :** les spines de pod répartissent uniformément les liens montants des leafs, et les switchs core sont comptés à partir des liens montants de tous les pods, par groupes.
- **Limite :** un design ne peut pas avoir plus de pods que le radix du spine. Au-delà, NetStack signale la limite de pods et ne dimensionne pas la fabric. Utilisez un switch à radix plus élevé.

**Quand l'utiliser :** pour un grand cluster de type SuperPOD comptant de nombreuses scalable units, où un jeu plat de spines ne convient plus.

## Dragonfly+

Une fabric Dragonfly+ est construite à partir de groupes. À l'intérieur d'un groupe, leafs et spines forment un fat-tree à deux niveaux. Les ports de spine non utilisés vers les leafs du groupe sont des ports globaux, qui relient les groupes entre eux. Chaque paire de groupes reçoit le même nombre de liens.

- **Périmètre :** fabrics de calcul InfiniBand uniquement. Ignoré en Ethernet et sur les fabrics de stockage.
- **Forme du groupe :** les spines par groupe valent par défaut les liens montants d'un leaf, et les leafs par groupe le nombre qui remplit un demi-radix de spine. Vous pouvez régler les deux.
- **Groupes :** autant de groupes que les leafs l'exigent. Les ports globaux d'un groupe sont les ports de spine restants. Une fabric peut compter au plus un groupe de plus que les ports globaux d'un groupe.
- **Limite de groupes :** si la cible exige plus de groupes, NetStack signale la limite et ne dimensionne pas la fabric. Modifiez la forme du groupe ou le switch.
- **Un seul groupe :** avec un groupe unique, il n'y a pas de liens globaux, et le résultat note qu'un fat-tree suffirait.
- **Câbles :** les liens entre groupes sont toujours des optiques.

**Quand l'utiliser :** pour une très grande fabric InfiniBand, lorsqu'un troisième niveau de switchs coûterait trop cher ou ne peut pas être construit. En contrepartie, la bande passante entre deux groupes est limitée à leurs liens directs : réservez-le aux charges qui gardent l'essentiel du trafic à l'intérieur d'un groupe, et vérifiez la prise en charge du routage auprès de votre constructeur.

## Quelle architecture choisir ?

1. Commencez par un fat-tree au débit de lien que supportent vos cartes réseau.
2. Si les nœuds sont des serveurs GPU avec une carte par GPU et que l'application utilise les rails, passez au rail-optimized, ou partez du préréglage correspondant.
3. Si vous avez besoin de réseaux indépendants pour la résilience, ajoutez des planes.
4. Si la fabric est trop grande pour deux niveaux et qu'elle est InfiniBand, comparez un fat-tree à trois niveaux, une fabric rail-optimized avec niveau core et le Dragonfly+. La nomenclature (BOM) donne les quantités de switchs et de câbles de chacun.
