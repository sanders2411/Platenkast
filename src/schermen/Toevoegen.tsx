import { type FormEvent, useRef, useState } from 'react'
import { CodeFout, type Discogs, type DiscogsAlbum } from '../discogs'
import { alleLabels, isDubbel } from '../kiezen'
import { type Muziekdatabase, voorbeeldhoes, type Zoekresultaat } from '../muziekdatabase'
import type { Plaat, PlaatInvoer } from '../types'
import { Plaatformulier } from './Plaatformulier'

interface Props {
  platen: Plaat[]
  database: Muziekdatabase
  discogs: Discogs
  onOpslaan(invoer: PlaatInvoer): Promise<unknown>
}

interface Invulling {
  begin: PlaatInvoer
  genreVoorstel?: string
  opmerking?: string
}

type Zoekstand = 'rust' | 'zoekt' | 'klaar' | 'fout' | 'haalt op'
type Discogsstand = 'rust' | 'zoekt' | 'klaar' | 'fout' | 'code fout'

const GEEN_HOES = 'De app mag hoezen van Discogs niet bewaren. Maak hieronder zelf een foto van de hoes.'

const LEEG: PlaatInvoer = { artiest: '', titel: '', nummers: [], labels: [] }

export function Toevoegen({ platen, database, discogs, onOpslaan }: Props) {
  const [tekst, setTekst] = useState('')
  const [stand, setStand] = useState<Zoekstand>('rust')
  const [resultaten, setResultaten] = useState<Zoekresultaat[]>([])
  const [discogsstand, setDiscogsstand] = useState<Discogsstand>('rust')
  const [uitDiscogs, setUitDiscogs] = useState<DiscogsAlbum[]>([])
  const zoekbeurt = useRef(0)
  const [invulling, setInvulling] = useState<Invulling>()

  async function zoek(e?: FormEvent) {
    e?.preventDefault()
    if (!tekst.trim()) return
    zoekbeurt.current++
    setStand('zoekt')
    setResultaten([])
    setDiscogsstand('rust')
    setUitDiscogs([])
    let gevonden: Zoekresultaat[] = []
    try {
      gevonden = await database.zoek(tekst)
      setResultaten(gevonden)
      setStand('klaar')
    } catch {
      setStand('fout')
    }
    if (!gevonden.length && discogs.ingesteld()) await zoekInDiscogs()
  }

  async function zoekInDiscogs() {
    const beurt = ++zoekbeurt.current
    setDiscogsstand('zoekt')
    try {
      const gevonden = await discogs.zoek(tekst)
      // Intussen kan er een nieuwe zoekopdracht gestart zijn.
      if (beurt !== zoekbeurt.current) return
      setUitDiscogs(gevonden)
      setDiscogsstand('klaar')
    } catch (fout) {
      if (beurt === zoekbeurt.current) setDiscogsstand(fout instanceof CodeFout ? 'code fout' : 'fout')
    }
  }

  async function kiesUitDiscogs(album: DiscogsAlbum) {
    setStand('haalt op')
    const [plaat] = await Promise.allSettled([discogs.haalPlaat(album.discogsId)])
    const gelukt = plaat.status === 'fulfilled' ? plaat.value : undefined
    setInvulling({
      begin: {
        artiest: gelukt?.artiest || album.artiest,
        titel: gelukt?.titel || album.titel,
        jaar: album.jaar,
        nummers: gelukt?.nummers ?? [],
        labels: [],
      },
      genreVoorstel: gelukt?.genre,
      opmerking: gelukt ? GEEN_HOES : `Het ophalen van de nummers is niet gelukt. ${GEEN_HOES}`,
    })
    setStand('klaar')
  }

  async function kies(album: Zoekresultaat) {
    setStand('haalt op')
    const [nummers, genre, hoes] = await Promise.allSettled([
      database.haalNummers(album.musicbrainzId),
      database.haalGenre(album.musicbrainzId),
      database.haalHoes(album.musicbrainzId),
    ])
    const mislukt = [nummers.status === 'rejected' && 'de nummers', hoes.status === 'rejected' && 'de hoes'].filter(
      Boolean,
    )
    setInvulling({
      begin: {
        artiest: album.artiest,
        titel: album.titel,
        jaar: album.jaar,
        nummers: nummers.status === 'fulfilled' ? nummers.value : [],
        labels: [],
        hoes: hoes.status === 'fulfilled' ? hoes.value : undefined,
        musicbrainzId: album.musicbrainzId,
      },
      genreVoorstel: genre.status === 'fulfilled' ? genre.value : undefined,
      opmerking: mislukt.length
        ? `Het ophalen van ${mislukt.join(' en ')} is niet gelukt. Je kunt de plaat wel opslaan.`
        : undefined,
    })
    setStand('klaar')
  }

  if (invulling) {
    return (
      <Plaatformulier
        {...invulling}
        database={database}
        discogs={discogs}
        bestaandeLabels={alleLabels(platen)}
        isDubbel={(artiest, titel) => isDubbel(platen, artiest, titel)}
        onOpslaan={onOpslaan}
        onAnnuleer={() => setInvulling(undefined)}
      />
    )
  }

  if (stand === 'haalt op') {
    return (
      <p className="bezig" role="status">
        <span className="draaischijf" />
        Gegevens ophalen…
      </p>
    )
  }

  const zelfInvoeren = (
    <button type="button" onClick={() => setInvulling({ begin: LEEG })}>
      Zelf invoeren
    </button>
  )

  return (
    <>
      <form className="rij" role="search" onSubmit={zoek}>
        <input
          type="search"
          aria-label="Artiest of album"
          placeholder="Artiest of album"
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
        />
        <button type="submit" className="hoofdknop" disabled={stand === 'zoekt'}>
          Zoeken
        </button>
      </form>
      {stand === 'zoekt' && (
        <p className="bezig" role="status">
          <span className="draaischijf" />
          Zoeken…
        </p>
      )}
      {stand === 'fout' && (
        <div className="melding" role="alert">
          <p>Zoeken is niet gelukt. Controleer je internetverbinding.</p>
          <button type="button" onClick={() => zoek()}>
            Opnieuw proberen
          </button>
        </div>
      )}
      {stand === 'klaar' && !resultaten.length && discogsstand !== 'zoekt' && !uitDiscogs.length && (
        <p role="status">Niets gevonden. Probeer minder woorden.</p>
      )}
      <ul className="resultaten">
        {resultaten.map((album) => (
          <li key={album.musicbrainzId}>
            <Resultaat
              plaatje={voorbeeldhoes(album.musicbrainzId)}
              titel={album.titel}
              artiest={album.artiest}
              extra={[album.jaar, album.soort !== 'Album' && album.soort].filter(Boolean).join(' · ')}
              onKies={() => kies(album)}
            />
          </li>
        ))}
      </ul>
      {uitDiscogs.length > 0 && (
        <section>
          <h3>Gevonden in Discogs</h3>
          <ul className="resultaten">
            {uitDiscogs.map((album) => (
              <li key={album.discogsId}>
                <Resultaat
                  plaatje={album.plaatje}
                  titel={album.titel}
                  artiest={album.artiest}
                  extra={album.jaar?.toString()}
                  onKies={() => kiesUitDiscogs(album)}
                />
              </li>
            ))}
          </ul>
          <p className="zacht">
            <a href="https://www.discogs.com" target="_blank" rel="noreferrer">
              Data provided by Discogs
            </a>
          </p>
        </section>
      )}
      {discogsstand === 'zoekt' && (
        <p className="bezig" role="status">
          <span className="draaischijf" />
          Zoeken in Discogs…
        </p>
      )}
      {discogsstand === 'klaar' && !uitDiscogs.length && resultaten.length > 0 && (
        <p role="status">Discogs heeft niets gevonden.</p>
      )}
      {discogsstand === 'fout' && (
        <p className="melding" role="alert">
          Zoeken in Discogs is niet gelukt. Probeer het zo nog eens.
        </p>
      )}
      {discogsstand === 'code fout' && (
        <p className="melding" role="alert">
          Discogs accepteert je code niet meer. Vul bij Instellingen een nieuwe in.
        </p>
      )}
      {(stand === 'klaar' || stand === 'fout') &&
        (discogs.ingesteld() ? (
          (discogsstand === 'rust' || discogsstand === 'fout') && (
            <button type="button" onClick={zoekInDiscogs}>
              Zoek ook in Discogs
            </button>
          )
        ) : (
          <p className="zacht">
            Staat je plaat er niet bij? Zet bij Instellingen Discogs aan om meer platen te vinden.
          </p>
        ))}
      {zelfInvoeren}
    </>
  )
}

interface ResultaatProps {
  plaatje?: string
  titel: string
  artiest: string
  extra?: string
  onKies(): void
}

function Resultaat({ plaatje, titel, artiest, extra, onKies }: ResultaatProps) {
  return (
    <button type="button" className="resultaat" onClick={onKies}>
      <img
        src={plaatje}
        alt=""
        loading="lazy"
        onError={(e) => {
          e.currentTarget.style.visibility = 'hidden'
        }}
      />
      <span>
        <strong>{titel}</strong>
        <span>{artiest}</span>
        <span className="zacht">{extra}</span>
      </span>
    </button>
  )
}
