import { useCallback, useEffect, useMemo, useRef } from 'react'
import { geleden, kalenderdag } from '../datum'
import { alleLabels, filterOpLabels, kiesWillekeurig, laatstGedraaid, sorteer, type Volgorde } from '../kiezen'
import { bladtekst, kleurenVoor, STANDAARD } from '../kleur'
import type { Collectie } from '../types'
import { Bak, type Bakbediening } from './Bak'
import { Icoon } from './Icoon'
import { Muur } from './Muur'
import { metOvergang } from './overgang'
import { Titel } from './Titel'

export interface Bladerstand {
  labels: string[]
  volgorde: Volgorde
  weergave: 'bak' | 'muur'
  /** Laat de hoezen in de bak vallen, na openen, filteren of toevoegen. */
  valt: boolean
  plaatId?: string
}

export const BEGINSTAND: Bladerstand = { labels: [], volgorde: 'artiest', weergave: 'bak', valt: true }

interface Props {
  collectie: Collectie
  stand: Bladerstand
  onStand(wijziging: Partial<Bladerstand>): void
  onDraai(plaatId: string): void
  onDraaiOngedaan(draaibeurtId: string): void
  onDetails(plaatId: string): void
  onToevoegen(): void
  onInstellingen(): void
}

const hoofdletter = (tekst: string) => tekst.charAt(0).toUpperCase() + tekst.slice(1)

export function Bladeren(props: Props) {
  const { collectie, stand, onStand, onDraai, onDraaiOngedaan, onDetails, onToevoegen, onInstellingen } = props
  const { platen, draaibeurten } = collectie
  const { volgorde, weergave } = stand
  const bak = useRef<Bakbediening>(null)

  const labels = useMemo(() => alleLabels(platen), [platen])
  // Een label kan intussen van de laatste plaat zijn verdwenen.
  const gekozen = stand.labels.filter((label) => labels.includes(label))
  const sleutel = gekozen.join('\n')
  const laatst = useMemo(() => laatstGedraaid(draaibeurten), [draaibeurten])

  // Bewust zonder `laatst`: draaien verschuift de rij pas bij een ander filter, een andere volgorde of andere platen.
  const rij = useMemo(() => sorteer(filterOpLabels(platen, gekozen), volgorde, laatst), [platen, sleutel, volgorde])
  const plek = Math.max(
    0,
    rij.findIndex((plaat) => plaat.id === stand.plaatId),
  )
  const plaat = rij[plek]

  const kleuren = plaat ? kleurenVoor(plaat) : STANDAARD
  const { veld, inkt } = kleuren
  useEffect(() => {
    document.body.style.setProperty('--veld', veld)
    document.body.style.setProperty('--inkt', inkt)
    document.body.style.setProperty('--bladtekst', bladtekst(kleuren))
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', veld)
  }, [veld, inkt])

  const naarPlek = useCallback((nieuw: number) => onStand({ plaatId: rij[nieuw]?.id, valt: false }), [rij, onStand])

  function filter(nieuw: Partial<Bladerstand>) {
    onStand({ ...nieuw, plaatId: undefined, valt: true })
  }

  function verras() {
    const id = kiesWillekeurig(
      rij.map((p) => p.id),
      plaat?.id,
    )
    if (id)
      bak.current?.rolNaar(
        rij.findIndex((p) => p.id === id),
        true,
      )
  }

  const vandaag = kalenderdag()
  const vandaagGedraaid = plaat && laatst.get(plaat.id) === vandaag

  return (
    <>
      <div className="boven">
        <button
          type="button"
          className="muurknop"
          aria-label="Alle hoezen"
          aria-pressed={weergave === 'muur'}
          onClick={() => metOvergang(() => onStand({ weergave: weergave === 'muur' ? 'bak' : 'muur', valt: false }))}
        >
          <Icoon naam={weergave === 'muur' ? 'bak' : 'muur'} />
        </button>
        <div className="chips" role="group" aria-label="Kies welke platen je ziet">
          <button
            type="button"
            aria-pressed={!gekozen.length && volgorde === 'artiest'}
            onClick={() => filter({ labels: [], volgorde: 'artiest' })}
          >
            Alles
          </button>
          <button
            type="button"
            aria-pressed={volgorde === 'langNietGedraaid'}
            onClick={() => filter({ volgorde: volgorde === 'artiest' ? 'langNietGedraaid' : 'artiest' })}
          >
            Lang niet gedraaid
          </button>
          {labels.map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={gekozen.includes(label)}
              onClick={() =>
                filter({ labels: gekozen.includes(label) ? gekozen.filter((l) => l !== label) : [...gekozen, label] })
              }
            >
              {hoofdletter(label)}
            </button>
          ))}
        </div>
      </div>

      {weergave === 'muur' && (
        <Muur
          platen={rij}
          onKies={(plaatId) => metOvergang(() => onStand({ weergave: 'bak', plaatId, valt: false }))}
          onToevoegen={onToevoegen}
          onInstellingen={onInstellingen}
        />
      )}
      {weergave === 'bak' && !plaat && (
        <div className="leeg">
          <p>Geen platen met deze labels samen.</p>
          <button type="button" className="hoofdknop" onClick={() => filter({ labels: [] })}>
            Filter wissen
          </button>
        </div>
      )}
      {weergave === 'bak' && plaat && (
        <>
          <div className="lint" aria-hidden="true" key={plaat.artiest}>
            {`${plaat.artiest}\u2002`.repeat(8)}
          </div>
          <Bak
            ref={bak}
            platen={rij}
            plek={plek}
            laatst={laatst}
            vandaag={vandaag}
            valt={stand.valt}
            onPlek={naarPlek}
            onDetails={onDetails}
          />
          <section className="bijschrift" aria-live="polite">
            <Titel key={plaat.id}>{plaat.titel}</Titel>
            <p>
              <span className="maker">{[plaat.artiest, plaat.jaar].filter(Boolean).join(', ')}</span>
              <span className="wanneer">
                <svg viewBox="0 0 20 20" role="img" aria-label="Laatst gedraaid">
                  <circle cx="10" cy="10" r="7" />
                </svg>
                {geleden(laatst.get(plaat.id))}
              </span>
            </p>
          </section>
          <div className="knoppen">
            <button type="button" className="rond" aria-label="Verras me" onClick={verras} disabled={rij.length < 2}>
              <Icoon naam="verras" />
            </button>
            <button
              type="button"
              className={vandaagGedraaid ? 'draaiknop aan' : 'draaiknop'}
              onClick={() => (vandaagGedraaid ? onDraaiOngedaan(`${plaat.id}:${vandaag}`) : onDraai(plaat.id))}
            >
              {vandaagGedraaid ? 'Toch niet gedraaid' : 'Deze draai ik'}
            </button>
            <button type="button" className="rond" aria-label="Plaat toevoegen" onClick={onToevoegen}>
              <Icoon naam="plus" />
            </button>
          </div>
        </>
      )}
    </>
  )
}
