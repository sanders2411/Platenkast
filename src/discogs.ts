import type { Nummer } from './types'

const DISCOGS = 'https://api.discogs.com'
const SLEUTEL = 'discogs-code'

export interface DiscogsAlbum {
  discogsId: number
  artiest: string
  titel: string
  jaar?: number
  /** Alleen om te tonen: de voorwaarden van Discogs staan bewaren niet toe. */
  plaatje?: string
}

export interface DiscogsPlaat {
  artiest: string
  titel: string
  genre?: string
  nummers: Nummer[]
}

/** Tweede bron voor platen die MusicBrainz niet kent. Werkt alleen met een persoonlijke code. */
export interface Discogs {
  ingesteld(): boolean
  /** Bewaart de code pas als Discogs hem accepteert. */
  stelIn(code: string): Promise<void>
  zetUit(): void
  zoek(tekst: string): Promise<DiscogsAlbum[]>
  haalPlaat(discogsId: number): Promise<DiscogsPlaat>
}

/** Discogs accepteert de persoonlijke code niet. */
export class CodeFout extends Error {}

interface Zoekantwoord {
  results: { id: number; master_id?: number | null; title: string; year?: string; thumb?: string }[]
}

interface Track {
  position: string
  title: string
  type_?: string
  sub_tracks?: Track[]
}

interface Uitgave {
  title: string
  artists?: { name: string; anv?: string; join?: string }[]
  genres?: string[]
  styles?: string[]
  tracklist?: Track[]
}

/** Discogs nummert artiesten met dezelfde naam, en zet een ster bij een afwijkende schrijfwijze. */
const zonderNummer = (naam: string) => naam.replace(/\*$/, '').replace(/\s\(\d+\)$/, '')

function artiestnaam(artiesten: Uitgave['artists'] = []): string {
  return artiesten
    .map(({ name, anv, join }, i) => {
      const tussen = i === artiesten.length - 1 || !join ? '' : join === ',' ? ', ' : ` ${join} `
      return zonderNummer(anv || name) + tussen
    })
    .join('')
}

const leesNummers = (tracks: Track[] = []): Nummer[] =>
  tracks.flatMap((track) => {
    if (track.type_ === 'heading') return []
    if (track.sub_tracks?.length) return leesNummers(track.sub_tracks)
    return [{ positie: track.position, titel: track.title }]
  })

export function maakDiscogs(
  haal: typeof fetch = (...invoer) => fetch(...invoer),
  opslag: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): Discogs {
  async function vraag<T>(pad: string, code = opslag.getItem(SLEUTEL)): Promise<T> {
    const antwoord = await haal(`${DISCOGS}/${pad}`, {
      headers: { Authorization: `Discogs token=${code}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (antwoord.status === 401) throw new CodeFout('Discogs accepteert de code niet')
    if (!antwoord.ok) throw new Error(`Discogs antwoordde met ${antwoord.status}`)
    return antwoord.json()
  }

  const zoekpad = (tekst: string, aantal: number) =>
    `database/search?${new URLSearchParams({ q: tekst, type: 'release', format: 'Vinyl', per_page: String(aantal) })}`

  return {
    ingesteld: () => Boolean(opslag.getItem(SLEUTEL)),

    async stelIn(invoer) {
      const code = invoer.trim()
      await vraag(zoekpad('vinyl', 1), code)
      opslag.setItem(SLEUTEL, code)
    },

    zetUit: () => opslag.removeItem(SLEUTEL),

    async zoek(tekst) {
      const { results } = await vraag<Zoekantwoord>(zoekpad(tekst, 50))
      const albums = new Map<string, DiscogsAlbum>()
      for (const { id, master_id, title, year, thumb } of results) {
        const [artiest, ...titel] = title.split(' - ')
        const jaar = Number(year) || undefined
        const sleutel = master_id ? `album ${master_id}` : `uitgave ${id}`
        const bekend = albums.get(sleutel)
        const ouder = !bekend || (jaar ?? 9999) < (bekend.jaar ?? 9999)
        albums.set(sleutel, {
          discogsId: ouder ? id : bekend.discogsId,
          artiest: zonderNummer(artiest),
          titel: titel.join(' - '),
          jaar: ouder ? jaar : bekend.jaar,
          plaatje: bekend?.plaatje || thumb || undefined,
        })
      }
      return [...albums.values()]
    },

    async haalPlaat(discogsId) {
      const uitgave = await vraag<Uitgave>(`releases/${discogsId}`)
      return {
        artiest: artiestnaam(uitgave.artists),
        titel: uitgave.title,
        genre: (uitgave.styles?.[0] ?? uitgave.genres?.[0])?.toLowerCase(),
        nummers: leesNummers(uitgave.tracklist),
      }
    },
  }
}
