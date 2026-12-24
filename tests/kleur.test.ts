import { expect, test } from 'vitest'
import { contrast, kiesKleuren, kleurenVoor } from '../src/kleur'
import { maakPlaat } from './hulp'

/** Maakt beeldpunten uit vlakken: [rood, groen, blauw, aandeel]. */
function beeld(...vlakken: [number, number, number, number][]) {
  return new Uint8ClampedArray(
    vlakken.flatMap(([r, g, b, n]) => Array.from({ length: n }, () => [r, g, b, 255]).flat()),
  )
}

const kanalen = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

test('kiest de opvallende steunkleur als grond en de hoofdkleur als vinyl', () => {
  const { veld, vinyl } = kiesKleuren(beeld([23, 70, 209, 70], [255, 90, 60, 18], [244, 241, 232, 12]))
  const [r, , b] = kanalen(veld)
  expect(r).toBeGreaterThan(b)
  const [vr, , vb] = kanalen(vinyl)
  expect(vb).toBeGreaterThan(vr)
})

test('een hoes met één kleur geeft die kleur als grond', () => {
  const [r, g, b] = kanalen(kiesKleuren(beeld([20, 140, 70, 100])).veld)
  expect(g).toBeGreaterThan(r)
  expect(g).toBeGreaterThan(b)
})

test('een zwart-witte hoes krijgt geen verzonnen kleur', () => {
  const [r, g, b] = kanalen(kiesKleuren(beeld([10, 10, 10, 60], [240, 240, 240, 40])).veld)
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(24)
})

test('tekst is op elke hoes leesbaar', () => {
  let zaad = 7
  const toeval = () => (zaad = (zaad * 16807) % 2147483647) % 256
  for (let i = 0; i < 400; i++) {
    const { veld, inkt } = kiesKleuren(
      beeld([toeval(), toeval(), toeval(), 60], [toeval(), toeval(), toeval(), 30], [toeval(), toeval(), toeval(), 10]),
    )
    expect(contrast(veld, inkt)).toBeGreaterThanOrEqual(4.5)
  }
})

test('zonder hoes krijgt een plaat steeds dezelfde vaste kleuren', () => {
  const plaat = maakPlaat({ artiest: 'Nina Simone', titel: 'Pastel Blues' })
  expect(kleurenVoor(plaat)).toEqual(kleurenVoor(maakPlaat({ artiest: 'Nina Simone', titel: 'Pastel Blues' })))
  expect(contrast(kleurenVoor(plaat).veld, kleurenVoor(plaat).inkt)).toBeGreaterThanOrEqual(4.5)
  const eigen = { veld: '#ffffff', inkt: '#000000', vinyl: '#ff0000' }
  expect(kleurenVoor({ ...plaat, kleuren: eigen })).toEqual(eigen)
})
