import { afterEach, expect, test, vi } from 'vitest'
import { kiesUitgave, maakMuziekdatabase, maakZoekvraag } from '../src/muziekdatabase'

afterEach(() => vi.useRealTimers())

/** Beantwoordt verzoeken op basis van een stuk van het adres. */
function nepInternet(antwoorden: Record<string, () => Response>) {
  const adressen: string[] = []
  const haal = (async (adres: string) => {
    adressen.push(adres)
    const sleutel = Object.keys(antwoorden).find((deel) => adres.includes(deel))
    if (!sleutel) throw new Error(`Onverwacht verzoek: ${adres}`)
    return antwoorden[sleutel]()
  }) as unknown as typeof fetch
  return { haal, adressen }
}

test('elk woord wordt in titel of artiest gezocht', () => {
  expect(maakZoekvraag('Miles Blue')).toBe(
    '(releasegroup:miles OR artist:miles) AND (releasegroup:blue OR artist:blue) AND primarytype:(album OR ep OR single)',
  )
})

test('losse leestekens vallen weg en bijzondere tekens worden onschadelijk gemaakt', () => {
  expect(maakZoekvraag('AC/DC & help!')).toBe(
    '(releasegroup:ac\\/dc OR artist:ac\\/dc) AND (releasegroup:help\\! OR artist:help\\!) AND primarytype:(album OR ep OR single)',
  )
  expect(maakZoekvraag(' & ')).toBe('')
})

test('zoek zet albums om, ook met meerdere artiesten of zonder jaar', async () => {
  const { haal } = nepInternet({
    'release-group?': () =>
      Response.json({
        'release-groups': [
          {
            id: 'rg1',
            title: 'Ella and Louis',
            'first-release-date': '1956-11',
            'primary-type': 'Album',
            'artist-credit': [{ name: 'Ella Fitzgerald', joinphrase: ' & ' }, { name: 'Louis Armstrong' }],
          },
          { id: 'rg2', title: 'Onbekend', 'first-release-date': '', 'artist-credit': [{ name: 'X' }] },
        ],
      }),
  })
  expect(await maakMuziekdatabase(haal, 0).zoek('ella louis')).toEqual([
    {
      musicbrainzId: 'rg1',
      artiest: 'Ella Fitzgerald & Louis Armstrong',
      titel: 'Ella and Louis',
      jaar: 1956,
      soort: 'Album',
    },
    { musicbrainzId: 'rg2', artiest: 'X', titel: 'Onbekend', jaar: undefined, soort: undefined },
  ])
})

test('zoeken zonder letters vraagt niets op', async () => {
  const { haal, adressen } = nepInternet({})
  expect(await maakMuziekdatabase(haal, 0).zoek('  ')).toEqual([])
  expect(adressen).toEqual([])
})

test('zoeken faalt als MusicBrainz een fout geeft', async () => {
  const { haal } = nepInternet({ 'release-group?': () => new Response('', { status: 503 }) })
  await expect(maakMuziekdatabase(haal, 0).zoek('x')).rejects.toThrow('503')
})

test('kiesUitgave neemt de oudste vinyluitgave', () => {
  const uitgaven = [
    { id: 'cd', date: '1950', media: [{ format: 'CD' }] },
    { id: 'zonder datum', media: [{ format: 'Vinyl' }] },
    { id: 'later', date: '1997', media: [{ format: '12" Vinyl' }] },
    { id: 'eerst', date: '1959-08-17', media: [{ format: '12" Vinyl' }] },
  ]
  expect(kiesUitgave(uitgaven)?.id).toBe('eerst')
  expect(kiesUitgave([uitgaven[0]])?.id).toBe('cd')
  expect(kiesUitgave([])).toBeUndefined()
})

test('haalNummers leest alle platen van de gekozen uitgave', async () => {
  const { haal } = nepInternet({
    'release?': () => Response.json({ releases: [{ id: 'r1', date: '1970', media: [{ format: '12" Vinyl' }] }] }),
    'release/r1?': () =>
      Response.json({
        id: 'r1',
        media: [{ tracks: [{ number: 'A1', title: 'Een' }] }, { tracks: [{ number: 'C1', title: 'Twee' }] }],
      }),
  })
  expect(await maakMuziekdatabase(haal, 0).haalNummers('rg1')).toEqual([
    { positie: 'A1', titel: 'Een' },
    { positie: 'C1', titel: 'Twee' },
  ])
})

test('haalGenre geeft het meest gekozen genre', async () => {
  const { haal } = nepInternet({
    'release-group/rg1?': () =>
      Response.json({
        genres: [
          { name: 'bop', count: 2 },
          { name: 'modal jazz', count: 9 },
        ],
      }),
    'release-group/rg2?': () => Response.json({ genres: [] }),
  })
  const database = maakMuziekdatabase(haal, 0)
  expect(await database.haalGenre('rg1')).toBe('modal jazz')
  expect(await database.haalGenre('rg2')).toBeUndefined()
})

test('haalHoes geeft bytes, niets bij 404 en een fout bij storing', async () => {
  const { haal } = nepInternet({
    '/wel/': () => new Response(new Uint8Array([7, 8]), { headers: { 'content-type': 'image/png' } }),
    '/geen/': () => new Response('', { status: 404 }),
    '/storing/': () => new Response('', { status: 500 }),
  })
  const database = maakMuziekdatabase(haal, 0)
  const hoes = await database.haalHoes('wel')
  expect(hoes?.type).toBe('image/png')
  expect([...new Uint8Array(hoes!.gegevens)]).toEqual([7, 8])
  expect(await database.haalHoes('geen')).toBeUndefined()
  await expect(database.haalHoes('storing')).rejects.toThrow('500')
})

test('verzoeken aan MusicBrainz gaan met een tussenpoos de deur uit', async () => {
  vi.useFakeTimers()
  const { haal, adressen } = nepInternet({ 'release-group/': () => Response.json({}) })
  const database = maakMuziekdatabase(haal, 1100)
  const klaar = Promise.all([database.haalGenre('a'), database.haalGenre('b'), database.haalGenre('c')])
  await vi.advanceTimersByTimeAsync(0)
  expect(adressen).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(1100)
  expect(adressen).toHaveLength(2)
  await vi.advanceTimersByTimeAsync(1100)
  expect(adressen).toHaveLength(3)
  await klaar
})
