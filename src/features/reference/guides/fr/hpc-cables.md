# Câbles et optiques HPC

## En bref

Chaque lien d'une fabric HPC est un câble ou une paire d'optiques. Il existe quatre supports : le cuivre passif (DAC), le cuivre actif, le câble optique actif (AOC) et les optiques sur fibre. Le bon choix dépend de la distance et du débit de lane du port du switch. Plus les lanes sont rapides, moins elles portent loin sur cuivre.

## Que signifient les sigles ?

| Terme | Signification |
|---|---|
| DAC | Cuivre direct attach passif. Le moins cher, consommation minimale. Portée la plus courte. |
| ACC | Câble cuivre actif. Du cuivre avec un amplificateur de signal à chaque extrémité. Il consomme plus qu'un DAC. Le tableau des portées indique jusqu'où il porte pour chaque débit de lane. |
| AOC | Active optical cable. Fibre avec optiques intégrées. Léger, longueur fixe. |
| SR | Short reach, fibre multimode. À l'intérieur d'une salle. |
| DR | Fibre monomode parallèle, une fibre par lane. À travers une salle de grande taille. |
| FR | Fibre monomode avec plusieurs longueurs d'onde sur une paire. Entre salles. |
| MPO | Connecteur multifibre. Transporte toutes les lanes d'une optique parallèle. |
| LC | Petit connecteur à deux fibres, utilisé par les optiques FR. |
| QSFP28, QSFP56 | Cages à quatre lanes. Utilisées pour les ports 100 et 200 Gbit/s. |
| QSFP-DD, QSFP112 | Cages pour les ports 400 Gbit/s. |
| OSFP | Cage plus grande pour les ports 400 et 800 Gbit/s. Les switchs possèdent souvent une cage twin-port qui accueille deux ports. |
| OSFP224 | Cage OSFP à lanes de 200 Gbit/s, pour les ports 800 Gbit/s et les switchs 1,6 Tbit/s. |
| Twin-port | Une cage avec deux ports. Un switch de 32 cages de ce type offre 64 ports. |
| Breakout | Un port scindé en plusieurs ports plus lents, au moyen d'un câble répartiteur. |

## Quelle est la capacité d'une cage ?

La capacité d'une cage est le nombre de lanes multiplié par le débit d'une lane. Une cage de quatre lanes à 25 Gbit/s transporte 100 Gbit/s. Une cage de huit lanes à 100 Gbit/s transporte 800 Gbit/s. On compte les ports pour la taille du switch et les cages pour les optiques : une cage twin-port est une cage mais deux ports.

## Quelle portée pour chaque support ?

NetStack détermine la portée d'après le débit de lane du switch, c'est-à-dire la lane native de la cage. Un breakout conserve la ligne de la lane native : le chiffre est donc prudent.

```netstack
reach hpc
```

Par exemple, le cuivre passif porte {{reach:hpc:dac:25}} m sur une lane de 25 Gbit/s, mais seulement {{reach:hpc:dac:200}} m sur une lane de 200 Gbit/s. Les optiques sur fibre portent {{reach:hpc:optics:100}} m sur une lane de 100 Gbit/s.

## Quel câble pour quelle distance ?

| Distance | Choix |
|---|---|
| Même rack | Cuivre passif (DAC) sur les ports 100 à 400 Gbit/s. Sur les ports XDR 800 Gbit/s, cuivre actif. |
| Rack adjacent | Cuivre actif lorsque le tableau le permet, sinon un AOC. |
| Même rangée | AOC ou optiques short-reach sur fibre multimode. |
| Même salle | Optiques monomodes parallèles (DR) avec fibre MPO. |
| Entre salles | Optiques monomodes à plusieurs longueurs d'onde (FR) sur fibre LC. |

## Quelles règles NetStack applique-t-il ?

Vous choisissez le support pour les liens serveur-leaf et pour les liens switch-switch, ainsi que la distance de chacun. NetStack compte ensuite les pièces et vérifie la distance.

- **Optiques :** un transceiver à chaque extrémité de chaque lien, côté switch et côté carte réseau. Ce sont deux références différentes, car les optiques de switch et de carte ont des dissipateurs thermiques différents.
- **AOC :** pas de transceivers séparés. Le câble constitue la ligne de la nomenclature (BOM), un par lien.
- **DAC et cuivre actif :** pas de transceivers. Une cage twin-port reçoit un câble répartiteur : les câbles cuivre sont donc comptés par cage côté switch.
- **Contrôle de portée :** si la distance saisie dépasse la portée du support pour ce débit de lane, le résultat affiche un avertissement avec la portée maximale. Les liens d'un serveur vers son leaf, et d'un leaf vers le haut, utilisent le débit de lane du leaf. Les liens au-dessus de ce niveau, ainsi que les liens Dragonfly+ entre groupes, utilisent le débit de lane du spine.
- **Valeurs non confirmées :** certaines cellules de portée ne s'appuient sur aucun document constructeur. Un résultat qui en dépend le signale.
- **Consommation :** les câbles et optiques actifs augmentent sensiblement la consommation d'un switch par rapport au cuivre passif. Cela ne figure pas dans la nomenclature (BOM) : prévoyez vous-même le bilan de puissance.
- **Liens globaux Dragonfly+ :** les liens entre groupes sont toujours des optiques.
