import { expect, test } from 'vitest'
import {
  alleLabels,
  filterOpLabels,
  isDubbel,
  kiesWillekeurig,
  laatstGedraaid,
  normaliseerLabels,
  sorteer,
} from '../src/kiezen'
import { beurt, maakPlaat } from './hulp'

const titels = (platen: { titel: string }[]) => platen.map((plaat) => plaat.titel)

test('laatstGedraaid geeft per plaat de nieuwste datum', () => {
  const laatst = laatstGedraaid([beurt('a', '2026-03-01'), beurt('a', '2026-05-01'), beurt('a', '2026-04-01')])
  expect(laatst.get('a')).toBe('2026-05-01')
  expect(laatst.has('b')).toBe(false)
})

test('normaliseerLabels maakt klein, knipt spaties weg en verwijdert dubbele en lege', () => {
  expect(normaliseerLabels([' Jazz', 'jazz', '', 'Zondagochtend '])).toEqual(['jazz', 'zondagochtend'])
})

test('alleLabels geeft elk label één keer, op alfabet', () => {
  expect(alleLabels([maakPlaat({ labels: ['soul', 'jazz'] }), maakPlaat({ labels: ['jazz'] })])).toEqual([
    'jazz',
    'soul',
  ])
})

test('filterOpLabels houdt alleen platen over die alle labels hebben', () => {
  const beide = maakPlaat({ labels: ['jazz', 'rustig'] })
  const een = maakPlaat({ labels: ['jazz'] })
  expect(filterOpLabels([beide, een], ['jazz', 'rustig'])).toEqual([beide])
  expect(filterOpLabels([beide, een], [])).toEqual([beide, een])
})

test('sorteren op artiest negeert lidwoorden en zet dezelfde artiest op jaar', () => {
  const platen = [
    maakPlaat({ artiest: 'The Beatles', titel: 'Help!', jaar: 1965 }),
    maakPlaat({ artiest: 'De Dijk', titel: 'Nooit genoeg', jaar: 1991 }),
    maakPlaat({ artiest: 'The Beatles', titel: 'Zonder jaar' }),
    maakPlaat({ artiest: 'the beatles', titel: 'Please Please Me', jaar: 1963 }),
    maakPlaat({ artiest: 'ABBA', titel: 'Arrival', jaar: 1976 }),
  ]
  expect(titels(sorteer(platen, 'artiest', new Map()))).toEqual([
    'Arrival',
    'Please Please Me',
    'Help!',
    'Zonder jaar',
    'Nooit genoeg',
  ])
})

test('lang niet gedraaid: eerst nooit gedraaid op toevoegen, dan oudste draaidatum', () => {
  const platen = [
    maakPlaat({ id: 'recent', titel: 'recent' }),
    maakPlaat({ id: 'oud', titel: 'oud' }),
    maakPlaat({ titel: 'nooit, later toegevoegd', toegevoegdOp: '2026-02-01T00:00:00.000Z' }),
    maakPlaat({ titel: 'nooit, eerst toegevoegd', toegevoegdOp: '2026-01-01T00:00:00.000Z' }),
  ]
  const laatst = new Map([
    ['recent', '2026-06-01'],
    ['oud', '2026-03-01'],
  ])
  expect(titels(sorteer(platen, 'langNietGedraaid', laatst))).toEqual([
    'nooit, eerst toegevoegd',
    'nooit, later toegevoegd',
    'oud',
    'recent',
  ])
})

test('kiesWillekeurig kiest nooit de huidige plaat', () => {
  expect(kiesWillekeurig(['a', 'b', 'c'], 'a', () => 0)).toBe('b')
  expect(kiesWillekeurig(['a', 'b', 'c'], 'a', () => 0.999)).toBe('c')
  expect(kiesWillekeurig(['a'], 'a')).toBeUndefined()
})

test('isDubbel kijkt niet naar hoofdletters of spaties', () => {
  const platen = [maakPlaat({ artiest: 'Nina Simone', titel: 'Pastel Blues' })]
  expect(isDubbel(platen, ' nina simone ', 'PASTEL BLUES')).toBe(true)
  expect(isDubbel(platen, 'Nina Simone', 'Wild Is the Wind')).toBe(false)
})
