import { expect, test } from 'vitest'
import { herinneringNodig, KopieFout, leesKopie, maakKopie } from '../src/reservekopie'
import { beurt, hoes, maakPlaat } from './hulp'

const NU = new Date('2026-06-30T12:00:00.000Z')
const dagenTerug = (dagen: number) => new Date(NU.getTime() - dagen * 86_400_000).toISOString()

test('een kopie maken en teruglezen verliest niets', () => {
  const grote = new Uint8Array(100_000).map((_, i) => i % 256)
  const platen = [
    maakPlaat({
      jaar: 1959,
      nummers: [{ positie: 'A1', titel: 'So What' }],
      labels: ['jazz', 'één'],
      musicbrainzId: 'rg1',
      kleuren: { veld: '#ff5a3c', inkt: '#0a1640', vinyl: '#2a5cf0' },
      hoes: { type: 'image/png', gegevens: grote.buffer },
    }),
    maakPlaat({ hoes: hoes(0, 255) }),
    maakPlaat(),
  ]
  const beurten = [beurt('p1', '2026-05-01')]
  const terug = leesKopie(maakKopie(platen, beurten, NU))
  expect(terug).toEqual({ gemaaktOp: NU.toISOString(), platen, draaibeurten: beurten })
  expect(new Uint8Array(terug.platen[0].hoes!.gegevens)).toEqual(grote)
})

const geldig = () => JSON.parse(maakKopie([maakPlaat({ hoes: hoes(1) })], [beurt('p', '2026-05-01')], NU))

test.each([
  ['geen JSON', 'hallo'],
  ['een andere app', JSON.stringify({ ...geldig(), app: 'iets' })],
  ['geen platen', JSON.stringify({ ...geldig(), platen: undefined })],
  ['een plaat zonder titel', JSON.stringify({ ...geldig(), platen: [{ ...geldig().platen[0], titel: undefined }] })],
  [
    'een kapotte hoes',
    JSON.stringify({ ...geldig(), platen: [{ ...geldig().platen[0], hoes: { type: 'x', base64: '%' } }] }),
  ],
  [
    'een kapotte kleur',
    JSON.stringify({
      ...geldig(),
      platen: [{ ...geldig().platen[0], kleuren: { veld: 'url(x)', inkt: '#000000', vinyl: '#000000' } }],
    }),
  ],
  ['een kapotte datum', JSON.stringify({ ...geldig(), draaibeurten: [{ id: 'x', plaatId: 'p', datum: 'gisteren' }] })],
  ['null', 'null'],
])('weigert een bestand met %s', (_naam, tekst) => {
  expect(() => leesKopie(tekst)).toThrow(KopieFout)
})

test('weigert een nieuwere versie met een eigen melding', () => {
  expect(() => leesKopie(JSON.stringify({ ...geldig(), versie: 2 }))).toThrow('nieuwere versie')
})

test('herinnert niet zonder platen', () => {
  expect(herinneringNodig({ toegevoegdSindsKopie: 10 }, [], NU)).toBe(false)
})

test('herinnert vanaf 10 toegevoegde platen', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(1) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 9 }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 10 }, platen, NU)).toBe(true)
})

test('herinnert 30 dagen na de laatste kopie, of na de eerste plaat als er geen kopie is', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(2) }), maakPlaat({ toegevoegdOp: dagenTerug(31) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 0 }, platen, NU)).toBe(true)
  expect(herinneringNodig({ toegevoegdSindsKopie: 0, laatsteKopie: dagenTerug(29) }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 0, laatsteKopie: dagenTerug(30) }, platen, NU)).toBe(true)
})

test('zwijgt 7 dagen na wegtikken', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(60) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 20, herinneringWeggetikt: dagenTerug(6) }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 20, herinneringWeggetikt: dagenTerug(7) }, platen, NU)).toBe(true)
})
