import type { Discogs } from './discogs'
import type { Hoes, Nummer } from './types'

const MUSICBRAINZ = 'https://musicbrainz.org/ws/2'
/** Bij drukte is gemeten dat ongeveer de helft van de verzoeken wordt geweigerd. */
const POGINGEN = 6
const HOEZEN = 'https://coverartarchive.org/release-group'

export interface Zoekresultaat {
  musicbrainzId: string
  artiest: string
  titel: string
  jaar?: number
  /** Bijvoorbeeld "Album" of "EP". */
  soort?: string
}

export interface Muziekdatabase {
  zoek(tekst: string): Promise<Zoekresultaat[]>
  haalNummers(musicbrainzId: string): Promise<Nummer[]>
  haalGenre(musicbrainzId: string): Promise<string | undefined>
  /** Undefined als het archief geen hoes heeft. */
  haalHoes(musicbrainzId: string): Promise<Hoes | undefined>
}

interface Album {
  id: string
  title: string
  'first-release-date'?: string
  'primary-type'?: string
  'artist-credit'?: { name: string; joinphrase?: string }[]
}

interface Uitgave {
  id: string
  date?: string
  media?: { format?: string | null; tracks?: { number: string; title: string }[] }[]
}

export function voorbeeldhoes(musicbrainzId: string): string {
  return `${HOEZEN}/${musicbrainzId}/front-250`
}

/** Elk woord moet in de titel of in de artiest voorkomen. */
export function maakZoekvraag(tekst: string): string {
  const woorden = tekst
    .toLowerCase()
    .split(/\s+/)
    .filter((woord) => /[\p{L}\p{N}]/u.test(woord))
    .map((woord) => woord.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&'))
  if (!woorden.length) return ''
  const delen = woorden.map((woord) => `(releasegroup:${woord} OR artist:${woord})`)
  return `${delen.join(' AND ')} AND primarytype:(album OR ep OR single)`
}

/** Eerst vinyl, daarbinnen de oudste. Uitgaven zonder datum komen achteraan. */
export function sorteerUitgaven(uitgaven: Uitgave[]): Uitgave[] {
  const opVinyl = (uitgave: Uitgave) => uitgave.media?.some((deel) => /vinyl/i.test(deel.format ?? '')) ?? false
  return [...uitgaven].sort((a, b) => {
    if (opVinyl(a) !== opVinyl(b)) return opVinyl(a) ? -1 : 1
    return (a.date || '9999').localeCompare(b.date || '9999')
  })
}

/** Alleen letters en cijfers, zonder accenten en lidwoord vooraan, om schrijfwijzen te vergelijken. */
function kaal(tekst: string): string {
  return tekst
    .normalize('NFD')
    .toLowerCase()
    .replace(/^\s*(the|de|het)\s+/, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
}

interface Beschrijving {
  artiest: string
  titel: string
}

function hoortBij(plaat: Beschrijving) {
  const artiest = kaal(plaat.artiest)
  return (gevonden: Beschrijving) => {
    const naam = kaal(gevonden.artiest)
    return kaal(gevonden.titel) === kaal(plaat.titel) && (naam.includes(artiest) || artiest.includes(naam))
  }
}

async function nummersUitMusicBrainz(
  database: Pick<Muziekdatabase, 'zoek' | 'haalNummers'>,
  plaat: Beschrijving & { musicbrainzId?: string },
): Promise<Nummer[]> {
  if (plaat.musicbrainzId) return database.haalNummers(plaat.musicbrainzId)
  const passend = (await database.zoek(`${plaat.artiest} ${plaat.titel}`)).filter(hoortBij(plaat))
  // Een single heet vaak hetzelfde als het album.
  const album = passend.find((gevonden) => gevonden.soort === 'Album') ?? passend[0]
  return album ? database.haalNummers(album.musicbrainzId) : []
}

/**
 * Nummers bij een plaat, ook als die zelf is ingevoerd. Discogs springt bij als MusicBrainz niets heeft.
 * Leeg als het album niet zeker te herkennen is.
 */
export async function zoekNummers(
  database: Pick<Muziekdatabase, 'zoek' | 'haalNummers'>,
  plaat: Beschrijving & { musicbrainzId?: string },
  discogs?: Pick<Discogs, 'ingesteld' | 'zoek' | 'haalPlaat'>,
): Promise<Nummer[]> {
  const [eerste] = await Promise.allSettled([nummersUitMusicBrainz(database, plaat)])
  if (eerste.status === 'fulfilled' && eerste.value.length) return eerste.value
  if (discogs?.ingesteld()) {
    const album = (await discogs.zoek(`${plaat.artiest} ${plaat.titel}`)).find(hoortBij(plaat))
    if (album) return (await discogs.haalPlaat(album.discogsId)).nummers
  }
  if (eerste.status === 'rejected') throw eerste.reason
  return []
}

export function maakMuziekdatabase(
  haal: typeof fetch = (...invoer) => fetch(...invoer),
  tussenpoos = 1100,
): Muziekdatabase {
  let volgendeBeurt = 0

  /** MusicBrainz staat één verzoek per seconde toe. */
  async function wachtOpBeurt() {
    const nu = Date.now()
    const start = Math.max(nu, volgendeBeurt)
    volgendeBeurt = start + tussenpoos
    if (start > nu) await new Promise((klaar) => setTimeout(klaar, start - nu))
  }

  /** Bij drukte weigert MusicBrainz soms een verzoek; even later lukt het meestal wel. */
  async function vraag<T>(pad: string, velden: Record<string, string>): Promise<T> {
    const adres = `${MUSICBRAINZ}/${pad}?${new URLSearchParams({ ...velden, fmt: 'json' })}`
    for (let poging = 0; ; poging++) {
      await wachtOpBeurt()
      const laatste = poging === POGINGEN - 1
      let antwoord: Response
      try {
        antwoord = await haal(adres, { signal: AbortSignal.timeout(15_000) })
      } catch (fout) {
        // Alleen een verbroken verbinding is het proberen waard, en niet als het internet weg is.
        if (laatste || navigator.onLine === false || !(fout instanceof TypeError)) throw fout
        continue
      }
      if (antwoord.ok) return antwoord.json()
      if (laatste || (antwoord.status !== 429 && antwoord.status < 500))
        throw new Error(`MusicBrainz antwoordde met ${antwoord.status}`)
    }
  }

  return {
    async zoek(tekst) {
      const query = maakZoekvraag(tekst)
      if (!query) return []
      const antwoord = await vraag<{ 'release-groups': Album[] }>('release-group', { query, limit: '25' })
      return antwoord['release-groups'].map((album) => ({
        musicbrainzId: album.id,
        artiest: (album['artist-credit'] ?? []).map((deel) => deel.name + (deel.joinphrase ?? '')).join(''),
        titel: album.title,
        jaar: Number(album['first-release-date']?.slice(0, 4)) || undefined,
        soort: album['primary-type'],
      }))
    },

    async haalNummers(musicbrainzId) {
      const lijst = await vraag<{ releases: Uitgave[] }>('release', {
        'release-group': musicbrainzId,
        inc: 'media',
        limit: '100',
      })
      // Niet elke uitgave heeft een nummerlijst.
      for (const { id } of sorteerUitgaven(lijst.releases).slice(0, 3)) {
        const uitgave = await vraag<Uitgave>(`release/${id}`, { inc: 'recordings' })
        const nummers = (uitgave.media ?? []).flatMap((deel) =>
          (deel.tracks ?? []).map((nummer) => ({ positie: nummer.number, titel: nummer.title })),
        )
        if (nummers.length) return nummers
      }
      return []
    },

    async haalGenre(musicbrainzId) {
      const album = await vraag<{ genres?: { name: string; count: number }[] }>(`release-group/${musicbrainzId}`, {
        inc: 'genres',
      })
      return [...(album.genres ?? [])].sort((a, b) => b.count - a.count)[0]?.name
    },

    async haalHoes(musicbrainzId) {
      const antwoord = await haal(`${HOEZEN}/${musicbrainzId}/front-500`, { signal: AbortSignal.timeout(30_000) })
      if (antwoord.status === 404) return undefined
      if (!antwoord.ok) throw new Error(`Cover Art Archive antwoordde met ${antwoord.status}`)
      return {
        type: antwoord.headers.get('content-type') ?? 'image/jpeg',
        gegevens: await antwoord.arrayBuffer(),
      }
    },
  }
}
