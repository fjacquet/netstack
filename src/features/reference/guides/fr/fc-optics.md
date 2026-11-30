# Optiques Fibre Channel

## En bref

Chaque lien Fibre Channel utilise une paire d'optiques et de la fibre duplex avec connecteurs LC. Le débit de l'optique doit correspondre à celui du port du switch. La classe de fibre et la distance déterminent la portée.

## Que signifient les sigles ?

| Terme | Signification |
|---|---|
| SW, SWL, SN | Short wave. Laser sur fibre multimode, utilisé à l'intérieur d'un datacenter. |
| LW, LWL | Long wave. Laser sur fibre monomode, utilisé entre bâtiments. |
| ELWL | Extended long wave. Monomode, pour les liaisons les plus longues, telles que les liens inter-sites. |
| SFP, SFP+, SFP28 | La cage enfichable qui accueille l'optique. Les débits plus élevés utilisent des cages plus denses. |
| OM3, OM4, OM5 | Classes de fibre multimode. Plus le chiffre est élevé, plus la portée est grande. L'OM4 est le choix courant. |
| OS2 | Classe de fibre monomode, requise pour les LWL et ELWL. |
| LC | Le connecteur à deux fibres utilisé sur tous les liens Fibre Channel. |

## Quelle règle NetStack applique-t-il ?

- **Courte distance :** optiques short-wave sur fibre multimode OM4, lorsque la distance reste dans la portée de l'optique à ce débit. Exemple : une optique short-wave sur OM4 avec LC duplex.
- **Distance plus longue :** optiques long-wave sur fibre monomode OS2.
- **Très longue distance :** les optiques extended long-wave ne sont jamais choisies automatiquement. Chiffrez-les vous-même pour les liens inter-sites.
- **Aucune distance renseignée :** la ligne n'affiche que la portée.

## Portées du catalogue

```netstack
reach fc
```
