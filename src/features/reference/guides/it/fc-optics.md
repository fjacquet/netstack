# Ottiche Fibre Channel

## In sintesi

Ogni collegamento Fibre Channel usa una coppia di ottiche e fibra duplex con connettori LC. La velocità dell'ottica deve corrispondere a quella della porta dello switch. La classe della fibra e la distanza determinano la portata.

## Che cosa significano le sigle?

| Termine | Significato |
|---|---|
| SW, SWL, SN | Short wave. Laser su fibra multimodale, usato all'interno di un data center. |
| LW, LWL | Long wave. Laser su fibra monomodale, usato tra edifici. |
| ELWL | Extended long wave. Monomodale, per le tratte più lunghe, come i collegamenti tra sedi. |
| SFP, SFP+, SFP28 | La gabbia (cage) innestabile che ospita l'ottica. Le velocità più alte usano cage più dense. |
| OM3, OM4, OM5 | Classi di fibra multimodale. Un numero più alto arriva più lontano. OM4 è la scelta abituale. |
| OS2 | Classe di fibra monomodale, necessaria per LWL ed ELWL. |
| LC | Il connettore a due fibre usato su ogni collegamento Fibre Channel. |

## Quale regola applica NetStack?

- **Breve distanza:** ottiche short-wave su fibra multimodale OM4, quando la distanza rientra nella portata dell'ottica a quella velocità. Esempio: un'ottica short-wave su OM4 con LC duplex.
- **Distanza maggiore:** ottiche long-wave su fibra monomodale OS2.
- **Distanza molto lunga:** le ottiche extended long-wave non vengono mai scelte automaticamente. Vanno quotate a parte per i collegamenti tra sedi.
- **Nessuna distanza indicata:** la riga mostra solo la portata.

## Portate nel catalogo

```netstack
reach fc
```
