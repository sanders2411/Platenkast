import { useState } from 'react'
import { toonDatum } from '../datum'
import { alleLabels, isDubbel } from '../kiezen'
import type { Discogs } from '../discogs'
import type { Muziekdatabase } from '../muziekdatabase'
import type { Collectie, Plaat, PlaatInvoer } from '../types'
import { Hoesbeeld } from './Hoesbeeld'
import { Plaatformulier } from './Plaatformulier'

interface Props {
  plaat: Plaat
  collectie: Collectie
  database: Muziekdatabase
  discogs: Discogs
  onWijzig(invoer: PlaatInvoer): Promise<unknown>
  onVerwijder(): void
  onVerwijderDraaibeurt(id: string): void
}

export function PlaatScherm({
  plaat,
  collectie,
  database,
  discogs,
  onWijzig,
  onVerwijder,
  onVerwijderDraaibeurt,
}: Props) {
  const [stand, setStand] = useState<'bekijken' | 'aanpassen' | 'verwijderen'>('bekijken')
  const beurten = collectie.draaibeurten
    .filter((beurt) => beurt.plaatId === plaat.id)
    .sort((a, b) => b.datum.localeCompare(a.datum))

  if (stand === 'aanpassen') {
    const andere = collectie.platen.filter((ander) => ander.id !== plaat.id)
    return (
      <Plaatformulier
        database={database}
        discogs={discogs}
        begin={plaat}
        bestaandeLabels={alleLabels(collectie.platen)}
        isDubbel={(artiest, titel) => isDubbel(andere, artiest, titel)}
        onOpslaan={async (invoer) => {
          await onWijzig(invoer)
          setStand('bekijken')
        }}
        onAnnuleer={() => setStand('bekijken')}
      />
    )
  }

  return (
    <>
      <Hoesbeeld plaat={plaat} />
      <p>{[plaat.artiest, plaat.jaar].filter(Boolean).join(' · ')}</p>
      {plaat.labels.length > 0 && (
        <ul className="labels">
          {plaat.labels.map((label) => (
            <li key={label} className="label">
              {label}
            </li>
          ))}
        </ul>
      )}
      {plaat.nummers.length > 0 && (
        <section>
          <h3>Nummers</h3>
          <ul className="lijst">
            {plaat.nummers.map((nummer, i) => (
              <li key={i}>
                <span className="positie zacht">{nummer.positie}</span>
                <span>{nummer.titel}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Gedraaid</h3>
        {beurten.length ? (
          <ul className="lijst">
            {beurten.map((beurt) => (
              <li key={beurt.id}>
                <span>{toonDatum(beurt.datum)}</span>
                <button
                  type="button"
                  className="stil"
                  aria-label={`Verwijder draaibeurt van ${toonDatum(beurt.datum)}`}
                  onClick={() => onVerwijderDraaibeurt(beurt.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="zacht">Nog niet gedraaid</p>
        )}
      </section>
      {stand === 'verwijderen' ? (
        <div className="melding" role="alert">
          <p>Deze plaat en zijn draaidatums verwijderen? Dit kun je niet terugdraaien.</p>
          <div className="rij">
            <button type="button" className="gevaar" onClick={onVerwijder}>
              Ja, verwijderen
            </button>
            <button type="button" onClick={() => setStand('bekijken')}>
              Nee, bewaren
            </button>
          </div>
        </div>
      ) : (
        <div className="rij">
          <button type="button" onClick={() => setStand('aanpassen')}>
            Aanpassen
          </button>
          <button type="button" onClick={() => setStand('verwijderen')}>
            Verwijderen
          </button>
        </div>
      )}
    </>
  )
}
