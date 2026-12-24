import { type FormEvent, useState } from 'react'
import { verklein } from '../afbeelding'
import type { Discogs } from '../discogs'
import { normaliseerLabels } from '../kiezen'
import { type Muziekdatabase, zoekNummers } from '../muziekdatabase'
import type { Nummer, PlaatInvoer } from '../types'
import { Hoesbeeld } from './Hoesbeeld'
import { Labelkeuze } from './Labelkeuze'

interface Props {
  database: Muziekdatabase
  discogs: Discogs
  begin: PlaatInvoer
  bestaandeLabels: string[]
  genreVoorstel?: string
  /** Opmerking vooraf, bijvoorbeeld dat het ophalen deels mislukte. */
  opmerking?: string
  isDubbel(artiest: string, titel: string): boolean
  onOpslaan(invoer: PlaatInvoer): Promise<unknown>
  onAnnuleer(): void
}

export function Plaatformulier(props: Props) {
  const { database, discogs, begin, bestaandeLabels, genreVoorstel, opmerking, isDubbel, onOpslaan, onAnnuleer } = props
  const [artiest, setArtiest] = useState(begin.artiest)
  const [titel, setTitel] = useState(begin.titel)
  const [jaar, setJaar] = useState(begin.jaar?.toString() ?? '')
  const [nummers, setNummers] = useState(begin.nummers)
  const [labels, setLabels] = useState(begin.labels)
  const [hoes, setHoes] = useState(begin.hoes)
  const [melding, setMelding] = useState<string>()
  /** Artiest en titel waarvoor de waarschuwing al getoond is. */
  const [gewaarschuwd, setGewaarschuwd] = useState<string>()
  const [bezig, setBezig] = useState(false)
  const [haaltOp, setHaaltOp] = useState(false)

  const sleutel = `${artiest.trim()}\n${titel.trim()}`
  const tochOpslaan = gewaarschuwd === sleutel

  function wijzigNummer(plek: number, velden: Partial<Nummer>) {
    setNummers(nummers.map((nummer, i) => (i === plek ? { ...nummer, ...velden } : nummer)))
  }

  async function haalNummersOp() {
    if (!artiest.trim() || !titel.trim()) return setMelding('Vul eerst een artiest en een titel in.')
    setHaaltOp(true)
    setMelding(undefined)
    try {
      const gevonden = await zoekNummers(database, { artiest, titel, musicbrainzId: begin.musicbrainzId }, discogs)
      if (gevonden.length) setNummers(gevonden)
      else setMelding('Geen nummers gevonden. Controleer of de artiest en de titel goed gespeld zijn.')
    } catch {
      setMelding('Het ophalen van de nummers is niet gelukt. Probeer het zo nog eens.')
    }
    setHaaltOp(false)
  }

  async function kiesFoto(bestand: File | undefined) {
    if (!bestand) return
    try {
      setHoes(await verklein(bestand))
      setMelding(undefined)
    } catch {
      setMelding('Deze foto kan niet worden gelezen. Probeer een andere.')
    }
  }

  async function opslaan(e: FormEvent) {
    e.preventDefault()
    if (!artiest.trim() || !titel.trim()) return setMelding('Vul een artiest en een titel in.')
    if (jaar.trim() && !/^\d{4}$/.test(jaar.trim()))
      return setMelding('Vul het jaar in met vier cijfers, of laat het leeg.')
    if (!tochOpslaan && isDubbel(artiest, titel)) {
      setGewaarschuwd(sleutel)
      return setMelding('Je hebt al een plaat met deze artiest en titel.')
    }
    setBezig(true)
    try {
      await onOpslaan({
        artiest: artiest.trim(),
        titel: titel.trim(),
        jaar: jaar.trim() ? Number(jaar) : undefined,
        nummers: nummers
          .map((nummer) => ({ positie: nummer.positie.trim(), titel: nummer.titel.trim() }))
          .filter((nummer) => nummer.titel),
        labels: normaliseerLabels(labels),
        hoes,
        musicbrainzId: begin.musicbrainzId,
      })
    } catch {
      setMelding('Opslaan is niet gelukt. Controleer of er nog ruimte vrij is op je telefoon en probeer het opnieuw.')
      setBezig(false)
    }
  }

  return (
    <form className="formulier" onSubmit={opslaan} noValidate>
      {opmerking && <p className="opmerking">{opmerking}</p>}
      <Hoesbeeld plaat={{ hoes, artiest: artiest || 'Artiest', titel: titel || 'Titel' }} />
      <label className="knop">
        {hoes ? 'Andere foto kiezen' : 'Foto van de hoes toevoegen'}
        <input type="file" accept="image/*" className="onzichtbaar" onChange={(e) => kiesFoto(e.target.files?.[0])} />
      </label>
      <label>
        Artiest
        <input value={artiest} onChange={(e) => setArtiest(e.target.value)} />
      </label>
      <label>
        Titel
        <input value={titel} onChange={(e) => setTitel(e.target.value)} />
      </label>
      <label>
        Jaar
        <input inputMode="numeric" value={jaar} onChange={(e) => setJaar(e.target.value)} />
      </label>
      <Labelkeuze gekozen={labels} bestaande={bestaandeLabels} voorstel={genreVoorstel} onWijzig={setLabels} />
      <fieldset>
        <legend>Nummers</legend>
        {nummers.map((nummer, i) => (
          <div className="rij" key={i}>
            <input
              className="positie"
              aria-label={`Positie van nummer ${i + 1}`}
              placeholder="A1"
              value={nummer.positie}
              onChange={(e) => wijzigNummer(i, { positie: e.target.value })}
            />
            <input
              aria-label={`Titel van nummer ${i + 1}`}
              value={nummer.titel}
              onChange={(e) => wijzigNummer(i, { titel: e.target.value })}
            />
            <button
              type="button"
              className="stil"
              aria-label={`Verwijder nummer ${i + 1}`}
              onClick={() => setNummers(nummers.filter((_, plek) => plek !== i))}
            >
              ×
            </button>
          </div>
        ))}
        {!nummers.some((nummer) => nummer.titel.trim()) && (
          <button type="button" disabled={haaltOp} onClick={haalNummersOp}>
            {haaltOp ? 'Nummers zoeken…' : 'Nummers ophalen'}
          </button>
        )}
        <button type="button" onClick={() => setNummers([...nummers, { positie: '', titel: '' }])}>
          Nummer toevoegen
        </button>
      </fieldset>
      {melding && (
        <p className="melding" role="alert">
          {melding}
        </p>
      )}
      <div className="rij">
        <button type="submit" className="hoofdknop" disabled={bezig}>
          {tochOpslaan ? 'Toch opslaan' : 'Opslaan'}
        </button>
        <button type="button" onClick={onAnnuleer}>
          Annuleren
        </button>
      </div>
    </form>
  )
}
