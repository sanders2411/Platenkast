import { afterEach, expect, test, vi } from 'vitest'
import { maakMuziekdatabase, maakZoekvraag, sorteerUitgaven, zoekNummers } from '../src/muziekdatabase'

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

test('sorteerUitgaven zet de oudste vinyluitgave vooraan', () => {
  const uitgaven = [
    { id: 'cd', date: '1950', media: [{ format: 'CD' }] },
    { id: 'zonder datum', media: [{ format: 'Vinyl' }] },
    { id: 'later', date: '1997', media: [{ format: '12" Vinyl' }] },
    { id: 'eerst', date: '1959-08-17', media: [{ format: '12" Vinyl' }] },
  ]
  expect(sorteerUitgaven(uitgaven).map((uitgave) => uitgave.id)).toEqual(['eerst', 'later', 'zonder datum', 'cd'])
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

test('haalNummers neemt de volgende uitgave als de eerste geen nummers heeft', async () => {
  const { haal } = nepInternet({
    'release?': () =>
      Response.json({
        releases: [
          { id: 'leeg', date: '1970', media: [{ format: '12" Vinyl' }] },
          { id: 'vol', date: '1980', media: [{ format: '12" Vinyl' }] },
        ],
      }),
    'release/leeg?': () => Response.json({ id: 'leeg', media: [{}] }),
    'release/vol?': () => Response.json({ id: 'vol', media: [{ tracks: [{ number: 'A1', title: 'Een' }] }] }),
  })
  expect(await maakMuziekdatabase(haal, 0).haalNummers('rg1')).toEqual([{ positie: 'A1', titel: 'Een' }])
})

test('een geweigerd of afgebroken verzoek wordt opnieuw geprobeerd', async () => {
  const antwoorden = [
    () => new Response('', { status: 503 }),
    () => {
      throw new TypeError('Load failed')
    },
    () => Response.json({ genres: [{ name: 'soul', count: 1 }] }),
  ]
  const { haal, adressen } = nepInternet({ 'release-group/': () => antwoorden.shift()!() })
  expect(await maakMuziekdatabase(haal, 0).haalGenre('rg1')).toBe('soul')
  expect(adressen).toHaveLength(3)
})

test('een onbekend album wordt niet opnieuw geprobeerd', async () => {
  const { haal, adressen } = nepInternet({ 'release-group/': () => new Response('', { status: 404 }) })
  await expect(maakMuziekdatabase(haal, 0).haalGenre('rg1')).rejects.toThrow('404')
  expect(adressen).toHaveLength(1)
})

test('zoekNummers vindt een zelf ingevoerde plaat, ook met andere schrijfwijze', async () => {
  const nummers = [{ positie: 'A1', titel: 'Een' }]
  const database = {
    zoek: async () => [
      { musicbrainzId: 'ander', artiest: 'Beatles Tribute', titel: 'Abbey Road Live' },
      { musicbrainzId: 'goed', artiest: 'The Beatles', titel: 'Abbey Road' },
    ],
    haalNummers: async (id: string) => (id === 'goed' ? nummers : []),
  }
  expect(await zoekNummers(database, { artiest: 'beatles', titel: 'abbey road!' })).toEqual(nummers)
  expect(await zoekNummers(database, { artiest: 'Queen', titel: 'Abbey Road' })).toEqual([])
  expect(await zoekNummers(database, { artiest: 'x', titel: 'y', musicbrainzId: 'goed' })).toEqual(nummers)
})

test('zoekNummers kiest het album en niet de single met dezelfde naam', async () => {
  const gevonden = { artiest: 'Amy Winehouse', titel: 'Back to Black' }
  const haalNummers = vi.fn(async () => [])
  await zoekNummers(
    {
      zoek: async () => [
        { ...gevonden, musicbrainzId: 'single', soort: 'Single' },
        { ...gevonden, musicbrainzId: 'album', soort: 'Album' },
      ],
      haalNummers,
    },
    gevonden,
  )
  expect(haalNummers).toHaveBeenCalledWith('album')
})

test('ook na vijf weigeringen lukt het nog', async () => {
  let keer = 0
  const { haal } = nepInternet({
    'release-group/': () => (++keer < 6 ? new Response('', { status: 503 }) : Response.json({ genres: [] })),
  })
  await maakMuziekdatabase(haal, 0).haalGenre('rg1')
  expect(keer).toBe(6)
})

test('zonder internet volgt de fout meteen', async () => {
  vi.stubGlobal('navigator', { onLine: false })
  const { haal, adressen } = nepInternet({
    'release-group/': () => {
      throw new TypeError('Load failed')
    },
  })
  await expect(maakMuziekdatabase(haal, 0).haalGenre('rg1')).rejects.toThrow('Load failed')
  expect(adressen).toHaveLength(1)
  vi.unstubAllGlobals()
})
