import { expect, test } from 'vitest'
import { dagenGeleden, geleden, kalenderdag, stickertekst, toonDatum } from '../src/datum'

test('kalenderdag gebruikt de lokale dag, ook vlak voor middernacht', () => {
  expect(kalenderdag(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
})

test('toonDatum schrijft de datum voluit', () => {
  expect(toonDatum('2026-12-23')).toBe('23 december 2026')
})

const NU = new Date(2026, 11, 23, 0, 30)

test('dagenGeleden telt kalenderdagen, ook over de zomertijd heen', () => {
  expect(dagenGeleden('2026-12-23', NU)).toBe(0)
  expect(dagenGeleden('2026-12-22', NU)).toBe(1)
  expect(dagenGeleden('2026-06-23', NU)).toBe(183)
})

test.each([
  [undefined, 'Nog nooit'],
  ['2026-12-23', 'Vandaag'],
  ['2026-12-22', 'Gisteren'],
  ['2026-12-13', '10 dagen geleden'],
  ['2026-11-25', '4 weken geleden'],
  ['2026-05-20', '7 maanden geleden'],
  ['2025-12-01', '1 jaar geleden'],
  ['2024-06-01', '2 jaar geleden'],
])('geleden(%s) is "%s"', (datum, tekst) => {
  expect(geleden(datum, NU)).toBe(tekst)
})

test('de sticker verschijnt alleen als er iets te melden is', () => {
  const lang = '2026-01-01T12:00:00.000Z'
  expect(stickertekst('2026-12-23', lang, NU)).toBe('Draait nu')
  expect(stickertekst('2026-05-20', lang, NU)).toBe('Al 7 maanden stil')
  expect(stickertekst('2024-06-01', lang, NU)).toBe('Al 2 jaar stil')
  expect(stickertekst('2026-12-01', lang, NU)).toBeUndefined()
  expect(stickertekst(undefined, lang, NU)).toBe('Nog nooit gedraaid')
  // Pas toegevoegd: dan is nooit gedraaid geen nieuws.
  expect(stickertekst(undefined, '2026-12-10T12:00:00.000Z', NU)).toBeUndefined()
})
