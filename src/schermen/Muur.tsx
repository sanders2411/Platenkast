import type { Plaat } from '../types'
import { Hoesbeeld } from './Hoesbeeld'
import { Icoon } from './Icoon'

interface Props {
  platen: Plaat[]
  onKies(plaatId: string): void
  onToevoegen(): void
  onInstellingen(): void
}

/** Alle hoezen tegen elkaar. Bij een oneven aantal is de eerste groot, zodat de muur altijd vol is. */
export function Muur({ platen, onKies, onToevoegen, onInstellingen }: Props) {
  return (
    <div className="muur">
      {platen.map((plaat, i) => (
        <button
          key={plaat.id}
          type="button"
          className={i === 0 && platen.length % 2 ? 'tegel groot' : 'tegel'}
          data-hoes={plaat.id}
          aria-label={`Toon ${plaat.titel} van ${plaat.artiest}`}
          onClick={() => onKies(plaat.id)}
        >
          <Hoesbeeld plaat={plaat} />
        </button>
      ))}
      <button type="button" className="tegel actie" onClick={onToevoegen}>
        <Icoon naam="plus" />
        Plaat toevoegen
      </button>
      <button type="button" className="tegel actie" onClick={onInstellingen}>
        <Icoon naam="instellingen" />
        Instellingen
      </button>
    </div>
  )
}
