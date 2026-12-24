import { useCallback, useState } from 'react'
import { useCollectie } from './collectie'
import type { Discogs } from './discogs'
import type { Muziekdatabase } from './muziekdatabase'
import type { Opslag } from './opslag'
import { herinneringNodig } from './reservekopie'
import { Blad } from './schermen/Blad'
import { BEGINSTAND, Bladeren, type Bladerstand } from './schermen/Bladeren'
import { InstellingenScherm } from './schermen/InstellingenScherm'
import { PlaatScherm } from './schermen/PlaatScherm'
import { Toevoegen } from './schermen/Toevoegen'
import { Welkom } from './schermen/Welkom'

type Open = { naam: 'toevoegen' | 'instellingen' } | { naam: 'plaat'; id: string }

interface Props {
  opslag: Opslag
  database: Muziekdatabase
  discogs: Discogs
}

export function App({ opslag, database, discogs }: Props) {
  const { collectie, laadfout, acties } = useCollectie(opslag)
  const [open, setOpen] = useState<Open>()
  const [stand, setStand] = useState<Bladerstand>(BEGINSTAND)
  const [fout, setFout] = useState(false)

  const wijzigStand = useCallback((nieuw: Partial<Bladerstand>) => setStand((oud) => ({ ...oud, ...nieuw })), [])
  const toonDetails = useCallback((id: string) => setOpen({ naam: 'plaat', id }), [])

  if (laadfout) {
    return (
      <div className="app">
        <p className="melding" role="alert">
          Je collectie kan niet worden geopend. Sluit de app en open hem opnieuw.
        </p>
      </div>
    )
  }
  if (!collectie) return null

  const sluit = () => setOpen(undefined)

  /** Voor acties zonder eigen foutmelding. */
  function probeer(actie: Promise<unknown>, daarna?: () => void) {
    setFout(false)
    actie.then(daarna, () => setFout(true))
  }

  const plaat = open?.naam === 'plaat' ? collectie.platen.find((p) => p.id === open.id) : undefined
  const foutmelding = fout && (
    <p className="melding" role="alert">
      Opslaan is niet gelukt. Probeer het opnieuw.
    </p>
  )

  return (
    <div className="app">
      {!open && foutmelding}
      {herinneringNodig(collectie.instellingen, collectie.platen, new Date()) && (
        <div className="herinnering" role="status">
          <span>Tijd voor een reservekopie</span>
          <button type="button" onClick={() => setOpen({ naam: 'instellingen' })}>
            Maken
          </button>
          <button type="button" className="stil" onClick={() => probeer(acties.herinnerLater(collectie.instellingen))}>
            Later
          </button>
        </div>
      )}
      {collectie.platen.length ? (
        <Bladeren
          collectie={collectie}
          stand={stand}
          onStand={wijzigStand}
          onDraai={(id) => probeer(acties.draai(id))}
          onDraaiOngedaan={(id) => probeer(acties.verwijderDraaibeurt(id))}
          onDetails={toonDetails}
          onToevoegen={() => setOpen({ naam: 'toevoegen' })}
          onInstellingen={() => setOpen({ naam: 'instellingen' })}
        />
      ) : (
        <Welkom titel="Nog leeg">
          <p>Zoek je eerste plaat op artiest of album. De hoes en de nummers komen vanzelf mee.</p>
          <button type="button" className="hoofdknop" onClick={() => setOpen({ naam: 'toevoegen' })}>
            Eerste plaat toevoegen
          </button>
          <button type="button" onClick={() => setOpen({ naam: 'instellingen' })}>
            Reservekopie terugzetten
          </button>
        </Welkom>
      )}

      {open?.naam === 'toevoegen' && (
        <Blad titel="Plaat toevoegen" onSluit={sluit}>
          <Toevoegen
            platen={collectie.platen}
            database={database}
            discogs={discogs}
            onOpslaan={async (invoer) => {
              const nieuw = await acties.voegToe(invoer)
              // Zonder filter, anders kan de nieuwe plaat buiten beeld vallen.
              wijzigStand({ labels: [], weergave: 'bak', plaatId: nieuw.id, valt: true })
              sluit()
            }}
          />
        </Blad>
      )}
      {open?.naam === 'instellingen' && (
        <Blad titel="Instellingen" onSluit={sluit}>
          <InstellingenScherm
            discogs={discogs}
            collectie={collectie}
            onKopieGemaakt={acties.kopieGemaakt}
            onZetTerug={acties.zetTerug}
          />
        </Blad>
      )}
      {plaat && (
        <Blad titel={plaat.titel} onSluit={sluit}>
          {foutmelding}
          <PlaatScherm
            plaat={plaat}
            collectie={collectie}
            database={database}
            discogs={discogs}
            onWijzig={(invoer) => acties.wijzig(plaat, invoer)}
            onVerwijder={() => probeer(acties.verwijder(plaat.id), sluit)}
            onVerwijderDraaibeurt={(id) => probeer(acties.verwijderDraaibeurt(id))}
          />
        </Blad>
      )}
    </div>
  )
}
