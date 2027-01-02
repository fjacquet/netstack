# Guide Fibre Channel

## En bref

Un SAN Fibre Channel transporte le trafic de stockage entre les serveurs et les baies. NetStack conçoit deux fabrics indépendantes, A et B. Chaque serveur est raccordé aux deux, de même que chaque baie de stockage. Si une fabric entière tombe, l'autre maintient l'accès de tous les serveurs à leur stockage.

### Switch ou director ?

Un switch est un équipement fixe, d'une ou deux unités de hauteur. Un director est un châssis à emplacements, auquel on ajoute des lames au fil de la croissance du SAN. On choisit un switch pour les SAN de petite et moyenne taille. On choisit un director lorsqu'il faut de nombreux ports au même endroit, ou lorsqu'on veut ajouter de la capacité sans nouveaux équipements ni nouveau câblage.

### Qu'est-ce qu'une licence POD ?

Les switchs fixes sont livrés avec un nombre de base de ports activés. On en débloque d'autres par paliers, appelés POD, en achetant une licence pour chaque palier. Les ports de base sont ceux disponibles dès le premier jour. Le total des ports correspond aux ports physiques de l'équipement. On ne paie que les POD dont le design a besoin. Les directors n'utilisent pas de POD : ils sont licenciés par lame.

### Qu'est-ce qu'un ISL ?

Un inter-switch link (ISL) relie deux switchs d'une même fabric. Lorsqu'un switch ne suffit pas à accueillir tous les équipements, NetStack ajoute des switchs et des ISL. Chaque ISL occupe un port à chaque extrémité : une fabric multi-switchs réserve donc des ports à cet usage. NetStack dimensionne les ISL d'après le nombre de ports hôtes, de sorte que pas plus de {{fc:fanInMax}} hôtes ne partagent un ISL. Une fabric multi-switchs reçoit au moins un ISL par switch : les switchs forment un anneau qui résiste à la perte d'un lien. Une fabric à un seul switch n'en a aucun.

Par ailleurs, NetStack avertit lorsqu'une fabric compte plus de {{fc:fanInMax}} ports hôtes par port de stockage, car ce sont alors les ports de stockage qui deviennent le goulot d'étranglement. La solution consiste à ajouter des ports de stockage, non des ISL.

## Quel modèle choisir ?

On choisit la génération d'après le débit que supportent les serveurs et les baies. On choisit ensuite un switch ou un director d'après le nombre de ports.

### Switchs fixes

```netstack
models fc-switches
```

- **G710**: Le switch d'entrée de gamme. Convient à un petit SAN ou à un labo. Peu de ports de base, on en débloque davantage selon les besoins.
- **G720**: Le choix habituel pour un SAN de taille moyenne. Une unité de hauteur, avec une marge d'évolution par POD.
- **G730**: Un switch dense de deux unités pour un grand SAN sans director.
- **G820**: La génération la plus récente, au débit le plus élevé. À choisir pour les nouveaux projets qui exigent de la marge.
- **7850**: Il ne sert ni aux serveurs ni au stockage. Il étend un SAN entre sites via un réseau IP, pour la réplication.

### Directors

```netstack
models fc-directors
```

- **X7-4**: Un director compact pour un grand SAN, sur la génération actuelle.
- **X7-8**: Le plus grand châssis de la génération actuelle, pour un cœur de SAN.
- **X8-4**: Un director compact de la génération la plus récente.
- **X8-8**: Le plus grand châssis de la génération la plus récente, pour les plus grands cœurs de SAN.

## Câbles et optiques : quoi, quand

Le Fibre Channel utilise toujours de la fibre duplex avec des connecteurs LC. Il n'y a ni connecteur multifibre ni breakout côté SAN.

- **Dans la salle :** optiques short-wave sur fibre multimode, jusqu'à {{reach:fc:FC-64G-SW-SFP+}} sur fibre OM4 pour une optique 64 Gbit/s. Les autres débits diffèrent, voir l'onglet Optiques FC.
- **Liaisons plus longues :** optiques long-wave sur fibre monomode.
- **Entre sites :** optiques extended long-wave. NetStack ne les choisit pas à votre place. Chiffrez-les pour les liaisons inter-sites.

Voir l'onglet Optiques FC pour le glossaire et la règle exacte.

## Spécifications complètes

```netstack
specs fc-all
```
