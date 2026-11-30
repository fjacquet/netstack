# Câbles et optiques Ethernet

## En bref

Un lien entre deux switchs, ou entre un serveur et son leaf, nécessite un câble ou une paire d'optiques. Trois familles couvrent presque tous les cas : le cuivre (DAC), le câble optique actif (AOC) et les optiques sur fibre. Le bon choix dépend de la distance et du débit.

## Que signifient les sigles ?

Une référence d'optique se lit de gauche à droite : le débit, puis le type de lumière, puis le nombre de lanes.

| Terme | Signification |
|---|---|
| SR | Short reach. Laser sur fibre multimode. Utilisé à l'intérieur d'une salle. |
| LR | Long reach. Laser sur fibre monomode. Utilisé entre bâtiments. |
| SR4 | Short reach à quatre lanes. Quatre fibres transportent les données dans chaque sens. |
| DR4 | Quatre lanes sur fibre monomode, une fibre par lane. Distance moyenne. |
| FR4 | Quatre longueurs d'onde sur une paire de fibres monomodes. Distance moyenne. |
| LR4 | Quatre longueurs d'onde sur une paire de fibres monomodes. Longue distance. |
| SWL | Short-wave laser, nom Fibre Channel des optiques multimodes. |
| LWL | Long-wave laser, nom Fibre Channel des optiques monomodes. |
| ELWL | Extended long-wave laser. Monomode, pour les liaisons les plus longues. |
| OM3, OM4, OM5 | Classes de fibre multimode. Plus le chiffre est élevé, plus la portée est grande. L'OM4 est le choix courant. |
| OS2 | La classe de fibre monomode. Indispensable pour toute optique longue portée. |
| LC | Petit connecteur à deux fibres. Une fibre émet, l'autre reçoit. |
| MPO | Connecteur multifibre. Il transporte toutes les lanes d'une optique parallèle comme la SR4. |
| DAC | Direct attach copper. Un câble avec les connecteurs intégrés. Le moins cher, le plus court. |
| AOC | Active optical cable. Fibre avec optiques intégrées. Léger et souple, longueur fixe. |

## Quand utiliser le cuivre, l'AOC ou des optiques ?

| Choix | Atout | À utiliser quand |
|---|---|---|
| DAC | Le moins cher, consommation et latence minimales | Le serveur et son leaf sont dans le même rack. |
| AOC | Pas d'optiques séparées à acheter, câble léger | Le leaf est à quelques racks de distance. |
| Optiques sur fibre | Portée maximale, infrastructure fibre réutilisable | Liaisons à travers la salle ou entre rangées. |

## Quelle règle NetStack applique-t-il ?

NetStack détermine la référence à partir de la distance et du débit du lien. Les quantités de la nomenclature (BOM) ne changent pas.

- **DAC sélectionné :** cuivre passif tant que la distance reste dans la limite de {{reach:DAC:25}} m en 25 Gbit/s, ou de {{reach:DAC:100}} m en 100 Gbit/s. Au-delà, la ligne indique que la distance dépasse la portée du cuivre.
- **AOC sélectionné :** un câble optique actif jusqu'à sa portée. Au-delà, la ligne l'indique.
- **Fibre sélectionnée :** optiques multimodes sur OM4 pour les distances courtes, optiques monomodes sur OS2 pour les longues. En 25 Gbit/s, ce sont des optiques SR et LR avec connecteurs LC. En 100 Gbit/s, ce sont des SR4 avec MPO et des LR4 avec LC.
- **Entre leafs appairés :** un câble cuivre passif court.
- **Réseau d'administration :** câble réseau cuivre.

## Portées du catalogue

```netstack
reach ethernet
```

Le tableau indique la limite par type de câble et par débit de lien. La portée de la fibre est celle du monomode, qui est l'option la plus longue.
