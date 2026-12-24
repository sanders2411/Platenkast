import { beforeEach, expect, test, vi } from 'vitest'
import { CodeFout, maakDiscogs } from '../src/discogs'
import { zoekNummers } from '../src/muziekdatabase'

let bewaard: Map<string, string>
beforeEach(() => {
  bewaard = new Map()
})
const opslag = () => ({
  getItem: (sleutel: string) => bewaard.get(sleutel) ?? null,
  setItem: (sleutel: string, waarde: string) => void bewaard.set(sleutel, waarde),
  removeItem: (sleutel: string) => void bewaard.delete(sleutel),
})

function maak(antwoord: () => Response) {
  const haal = vi.fn(async (_adres: string, _opties?: RequestInit) => antwoord())
  return { haal, discogs: maakDiscogs(haal as unknown as typeof fetch, opslag()) }
}

test('een code wordt pas bewaard als Discogs hem accepteert', async () => {
  const goed = maak(() => Response.json({ results: [] }))
  await goed.discogs.stelIn('  abc ')
  expect(goed.discogs.ingesteld()).toBe(true)
  expect(goed.haal.mock.calls[0][1]?.headers).toEqual({ Authorization: 'Discogs token=abc' })
  goed.discogs.zetUit()
  expect(goed.discogs.ingesteld()).toBe(false)

  const fout = maak(() => new Response('{}', { status: 401 }))
  await expect(fout.discogs.stelIn('nee')).rejects.toBeInstanceOf(CodeFout)
  expect(fout.discogs.ingesteld()).toBe(false)
})

test('de code staat nooit in het adres', async () => {
  const { haal, discogs } = maak(() => Response.json({ results: [] }))
  await discogs.stelIn('geheim')
  await discogs.zoek('rumours')
  for (const [adres] of haal.mock.calls) expect(adres).not.toContain('geheim')
})

test('persingen van hetzelfde album vormen één resultaat met de oudste persing', async () => {
  const { discogs } = maak(() =>
    Response.json({
      results: [
        {
          id: 1,
          master_id: 9,
          title: 'Nirvana (2) - Rainbow Chaser',
          year: '1987',
          thumb: 'https://i.discogs.com/1.jpg',
        },
        { id: 2, master_id: 9, title: 'Nirvana (2) - Rainbow Chaser', year: '1968', thumb: '' },
        { id: 3, master_id: 0, title: 'Los - Zonder Jaar - Live' },
        { id: 4, master_id: 0, title: 'Los - Anders', year: '1970' },
      ],
    }),
  )
  expect(await discogs.zoek('x')).toEqual([
    {
      discogsId: 2,
      artiest: 'Nirvana',
      titel: 'Rainbow Chaser',
      jaar: 1968,
      plaatje: 'https://i.discogs.com/1.jpg',
    },
    { discogsId: 3, artiest: 'Los', titel: 'Zonder Jaar - Live', jaar: undefined, plaatje: undefined },
    { discogsId: 4, artiest: 'Los', titel: 'Anders', jaar: 1970, plaatje: undefined },
  ])
})

test('haalPlaat leest artiesten, stijl en nummers, zonder kopjes', async () => {
  const { discogs } = maak(() =>
    Response.json({
      title: 'Samen',
      artists: [
        { name: 'Ella (3)', anv: '', join: '&' },
        { name: 'Armstrong, Louis', anv: 'Louis', join: '' },
      ],
      genres: ['Jazz'],
      styles: ['Swing'],
      tracklist: [
        { type_: 'heading', position: '', title: 'Kant een' },
        { type_: 'track', position: 'A1', title: 'Een' },
        { type_: 'index', position: '', title: 'Suite', sub_tracks: [{ position: 'B1a', title: 'Deel 1' }] },
      ],
    }),
  )
  expect(await discogs.haalPlaat(5)).toEqual({
    artiest: 'Ella & Louis',
    titel: 'Samen',
    genre: 'swing',
    nummers: [
      { positie: 'A1', titel: 'Een' },
      { positie: 'B1a', titel: 'Deel 1' },
    ],
  })
})

test('zoekNummers gaat naar Discogs als MusicBrainz niets heeft of een storing heeft', async () => {
  const nummers = [{ positie: 'A1', titel: 'Een' }]
  const discogs = {
    ingesteld: () => true,
    zoek: async () => [{ discogsId: 7, artiest: 'Lokale Band', titel: 'Eigen Beheer' }],
    haalPlaat: async () => ({ artiest: 'Lokale Band', titel: 'Eigen Beheer', nummers }),
  }
  const plaat = { artiest: 'lokale band', titel: 'eigen beheer' }
  const leeg = { zoek: async () => [], haalNummers: async () => [] }
  const storing = {
    ...leeg,
    zoek: async () => {
      throw new Error('storing')
    },
  }
  expect(await zoekNummers(leeg, plaat, discogs)).toEqual(nummers)
  expect(await zoekNummers(storing, plaat, discogs)).toEqual(nummers)
  expect(await zoekNummers(leeg, plaat, { ...discogs, ingesteld: () => false })).toEqual([])
  await expect(zoekNummers(storing, { ...plaat, titel: 'anders' }, discogs)).rejects.toThrow('storing')
})
