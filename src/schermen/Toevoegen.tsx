import { type FormEvent, useState } from 'react'
import { alleLabels, isDubbel } from '../kiezen'
import { type Muziekdatabase, voorbeeldhoes, type Zoekresultaat } from '../muziekdatabase'
import type { Plaat, PlaatInvoer } from '../types'
import { Plaatformulier } from './Plaatformulier'

interface Props {
  platen: Plaat[]
  database: Muziekdatabase
  onOpslaan(invoer: PlaatInvoer): Promise<unknown>
}

interface Invulling {
  begin: PlaatInvoer
  genreVoorstel?: string
  opmerking?: string
}

type Zoekstand = 'rust' | 'zoekt' | 'klaar' | 'fout' | 'haalt op'

const LEEG: PlaatInvoer = { artiest: '', titel: '', nummers: [], labels: [] }

export function Toevoegen({ platen, database, onOpslaan }: Props) {
  const [tekst, setTekst] = useState('')
  const [stand, setStand] = useState<Zoekstand>('rust')
  const [resultaten, setResultaten] = useState<Zoekresultaat[]>([])
  const [invulling, setInvulling] = useState<Invulling>()

  async function zoek(e?: FormEvent) {
    e?.preventDefault()
    if (!tekst.trim()) return
    setStand('zoekt')
    setResultaten([])
    try {
      setResultaten(await database.zoek(tekst))
      setStand('klaar')
    } catch {
      setStand('fout')
    }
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
        Hoes en nummers ophalen…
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
      {stand === 'klaar' && !resultaten.length && <p role="status">Niets gevonden. Probeer minder woorden.</p>}
      <ul className="resultaten">
        {resultaten.map((album) => (
          <li key={album.musicbrainzId}>
            <button type="button" className="resultaat" onClick={() => kies(album)}>
              <img
                src={voorbeeldhoes(album.musicbrainzId)}
                alt=""
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.visibility = 'hidden'
                }}
              />
              <span>
                <strong>{album.titel}</strong>
                <span>{album.artiest}</span>
                <span className="zacht">
                  {[album.jaar, album.soort !== 'Album' && album.soort].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {zelfInvoeren}
    </>
  )
}
