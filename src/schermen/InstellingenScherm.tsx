import { type ChangeEvent, useState } from 'react'
import { kalenderdag, toonDatum } from '../datum'
import { deelBestand } from '../delen'
import { type Kopie, KopieFout, leesKopie, maakKopie } from '../reservekopie'
import type { Discogs } from '../discogs'
import type { Collectie } from '../types'
import { Discogscode } from './Discogscode'

interface Props {
  discogs: Discogs
  collectie: Collectie
  onKopieGemaakt(): Promise<unknown>
  onZetTerug(kopie: Kopie): Promise<unknown>
}

const aantalPlaten = (aantal: number) => (aantal === 1 ? '1 plaat' : `${aantal} platen`)
const dag = (moment: string) => toonDatum(kalenderdag(new Date(moment)))

export function InstellingenScherm({ discogs, collectie, onKopieGemaakt, onZetTerug }: Props) {
  const [gekozen, setGekozen] = useState<Kopie>()
  const [melding, setMelding] = useState<string>()
  const { platen, draaibeurten, instellingen } = collectie

  async function maak() {
    setMelding(undefined)
    const nu = new Date()
    const bestand = new File([maakKopie(platen, draaibeurten, nu)], `platenkast-${kalenderdag(nu)}.json`, {
      type: 'application/json',
    })
    try {
      if (!(await deelBestand(bestand))) return
      await onKopieGemaakt()
      setMelding('Reservekopie gemaakt.')
    } catch {
      setMelding('De reservekopie is niet gelukt. Probeer het opnieuw.')
    }
  }

  async function kies(e: ChangeEvent<HTMLInputElement>) {
    const bestand = e.target.files?.[0]
    e.target.value = '' // Zo kan hetzelfde bestand opnieuw gekozen worden.
    if (!bestand) return
    setMelding(undefined)
    setGekozen(undefined)
    try {
      setGekozen(leesKopie(await bestand.text()))
    } catch (fout) {
      setMelding(fout instanceof KopieFout ? fout.message : 'Dit bestand kan niet worden gelezen.')
    }
  }

  async function zetTerug(kopie: Kopie) {
    try {
      await onZetTerug(kopie)
      setMelding(`Teruggezet: ${aantalPlaten(kopie.platen.length)}.`)
    } catch {
      setMelding('Terugzetten is niet gelukt. Je collectie is niet gewijzigd.')
    }
    setGekozen(undefined)
  }

  return (
    <>
      <p>Je hebt {aantalPlaten(platen.length)} in je platenkast.</p>
      <h3>Reservekopie</h3>
      <p>
        Je collectie staat alleen op deze telefoon. Bewaar af en toe een kopie, bijvoorbeeld in iCloud Drive via ‘Bewaar
        in Bestanden’.
      </p>
      <p className="zacht">
        {instellingen.laatsteKopie ? `Laatste kopie: ${dag(instellingen.laatsteKopie)}` : 'Nog geen kopie gemaakt'}
      </p>
      <button type="button" className="hoofdknop" onClick={maak} disabled={!platen.length}>
        Reservekopie maken
      </button>
      <label className="knop">
        Reservekopie terugzetten
        <input type="file" accept=".json,application/json" className="onzichtbaar" onChange={kies} />
      </label>
      {gekozen && (
        <div className="melding" role="alert">
          <p>
            In deze kopie van {dag(gekozen.gemaaktOp)} zit{gekozen.platen.length === 1 ? '' : 'ten'}{' '}
            {aantalPlaten(gekozen.platen.length)}. Terugzetten vervangt je huidige collectie van{' '}
            {aantalPlaten(platen.length)}.
          </p>
          <div className="rij">
            <button type="button" className="gevaar" onClick={() => zetTerug(gekozen)}>
              Vervang mijn collectie
            </button>
            <button type="button" onClick={() => setGekozen(undefined)}>
              Annuleren
            </button>
          </div>
        </div>
      )}
      {melding && (
        <p className="opmerking" role="status">
          {melding}
        </p>
      )}
      <Discogscode discogs={discogs} />
    </>
  )
}
