import { describe, expect, it } from 'vitest'
import en from './locales/en/translation.json'
import fr from './locales/fr/translation.json'
import de from './locales/de/translation.json'
import it_ from './locales/it/translation.json'

const flatten = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? flatten(v, `${p}${k}.`) : [`${p}${k}`]
  )

describe('locale key parity', () => {
  const ref = flatten(en).sort()
  it.each([['fr', fr], ['de', de], ['it', it_]])('%s has the same keys as en', (_, loc) => {
    expect(flatten(loc).sort()).toEqual(ref)
  })
})
