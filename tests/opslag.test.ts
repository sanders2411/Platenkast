import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { maakOpslag, type Opslag } from '../src/opslag'
import { beurt, hoes, maakPlaat } from './hulp'

let opslag: Opslag
let teller = 0

beforeEach(() => {
  opslag = maakOpslag(`test-${++teller}`)
})

test('begint leeg', async () => {
  expect(await opslag.alles()).toEqual({ platen: [], draaibeurten: [], instellingen: { toegevoegdSindsKopie: 0 } })
})

test('bewaart een plaat met hoes en telt hem voor de herinnering', async () => {
  const plaat = maakPlaat({ hoes: hoes(1, 2, 255) })
  await opslag.voegToe(plaat)
  const { platen, instellingen } = await opslag.alles()
  expect(platen).toEqual([plaat])
  expect([...new Uint8Array(platen[0].hoes!.gegevens)]).toEqual([1, 2, 255])
  expect(instellingen.toegevoegdSindsKopie).toBe(1)
})

test('een plaat wijzigen telt niet als toevoegen', async () => {
  const plaat = maakPlaat()
  await opslag.voegToe(plaat)
  await opslag.wijzig({ ...plaat, titel: 'Nieuw' })
  const { platen, instellingen } = await opslag.alles()
  expect(platen.map((p) => p.titel)).toEqual(['Nieuw'])
  expect(instellingen.toegevoegdSindsKopie).toBe(1)
})

test('twee keer draaien op één dag telt één keer', async () => {
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  expect((await opslag.alles()).draaibeurten).toHaveLength(1)
})

test('een plaat verwijderen haalt ook zijn draaibeurten weg, en alleen die', async () => {
  await opslag.voegToe(maakPlaat({ id: 'a' }))
  await opslag.voegToe(maakPlaat({ id: 'b' }))
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  await opslag.bewaarDraaibeurt(beurt('b', '2026-05-01'))
  await opslag.verwijder('a')
  const { platen, draaibeurten } = await opslag.alles()
  expect(platen.map((p) => p.id)).toEqual(['b'])
  expect(draaibeurten).toEqual([beurt('b', '2026-05-01')])
})

test('vervangAlles vervangt platen, draaibeurten en instellingen', async () => {
  await opslag.voegToe(maakPlaat({ id: 'oud' }))
  const nieuw = {
    platen: [maakPlaat({ id: 'nieuw' })],
    draaibeurten: [beurt('nieuw', '2026-05-01')],
    instellingen: { toegevoegdSindsKopie: 0, laatsteKopie: '2026-05-02T00:00:00.000Z' },
  }
  await opslag.vervangAlles(nieuw)
  expect(await opslag.alles()).toEqual(nieuw)
})

test('mislukt vervangen halverwege, dan blijft de oude collectie staan', async () => {
  const oud = maakPlaat({ id: 'oud' })
  await opslag.voegToe(oud)
  const onbewaarbaar = { ...maakPlaat({ id: 'stuk' }), titel: (() => {}) as unknown as string }
  await expect(
    opslag.vervangAlles({
      platen: [maakPlaat({ id: 'nieuw' }), onbewaarbaar],
      draaibeurten: [],
      instellingen: { toegevoegdSindsKopie: 0 },
    }),
  ).rejects.toThrow()
  expect((await opslag.alles()).platen).toEqual([oud])
})
