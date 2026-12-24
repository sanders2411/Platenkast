import type { Hoes, Nummer } from './types'

const MUSICBRAINZ = 'https://musicbrainz.org/ws/2'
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
export function kiesUitgave(uitgaven: Uitgave[]): Uitgave | undefined {
  const opVinyl = (uitgave: Uitgave) => uitgave.media?.some((deel) => /vinyl/i.test(deel.format ?? '')) ?? false
  return [...uitgaven].sort((a, b) => {
    if (opVinyl(a) !== opVinyl(b)) return opVinyl(a) ? -1 : 1
    return (a.date || '9999').localeCompare(b.date || '9999')
  })[0]
}

export function maakMuziekdatabase(
  haal: typeof fetch = (...invoer) => fetch(...invoer),
  tussenpoos = 1100,
): Muziekdatabase {
  let volgendeBeurt = 0

  /** MusicBrainz staat één verzoek per seconde toe. */
  async function vraag<T>(pad: string, velden: Record<string, string>): Promise<T> {
    const nu = Date.now()
    const start = Math.max(nu, volgendeBeurt)
    volgendeBeurt = start + tussenpoos
    if (start > nu) await new Promise((klaar) => setTimeout(klaar, start - nu))
    const antwoord = await haal(`${MUSICBRAINZ}/${pad}?${new URLSearchParams({ ...velden, fmt: 'json' })}`, {
      signal: AbortSignal.timeout(15_000),
    })
    if (!antwoord.ok) throw new Error(`MusicBrainz antwoordde met ${antwoord.status}`)
    return antwoord.json()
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
      const gekozen = kiesUitgave(lijst.releases)
      if (!gekozen) return []
      const uitgave = await vraag<Uitgave>(`release/${gekozen.id}`, { inc: 'recordings' })
      return (uitgave.media ?? []).flatMap((deel) =>
        (deel.tracks ?? []).map((nummer) => ({ positie: nummer.number, titel: nummer.title })),
      )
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
