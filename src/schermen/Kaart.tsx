import { type CSSProperties, memo } from 'react'
import { kleurenVoor } from '../kleur'
import type { Plaat } from '../types'
import { Hoesbeeld } from './Hoesbeeld'

const STER = Array.from({ length: 32 }, (_, i) => {
  const hoek = (i * Math.PI) / 16
  const straal = i % 2 ? 43 : 49
  return `${(Math.cos(hoek) * straal).toFixed(1)},${(Math.sin(hoek) * straal).toFixed(1)}`
}).join(' ')

interface Props {
  plaat: Plaat
  laag: number
  /** Vertraging van de valanimatie in milliseconden, of undefined om niet te vallen. */
  valt?: number
  vooraan: boolean
  omgedraaid: boolean
  draaitNu: boolean
  sticker?: string
  onDraaiOm(): void
  onDetails(plaatId: string): void
}

/** Eén plaat in de bak: vinyl, hoes met voor- en achterkant en eventueel een sticker. */
export const Kaart = memo(function Kaart(props: Props) {
  const { plaat, laag, valt, vooraan, omgedraaid, draaitNu, sticker, onDraaiOm, onDetails } = props
  const { veld, inkt, vinyl } = kleurenVoor(plaat)
  const klassen = ['kaart', vooraan && 'vooraan', omgedraaid && 'om', draaitNu && 'speelt'].filter(Boolean).join(' ')

  return (
    <article
      className={klassen}
      inert={!vooraan}
      style={{ zIndex: laag, '--k-veld': veld, '--k-inkt': inkt, '--k-vinyl': vinyl } as CSSProperties}
    >
      <div className={valt === undefined ? 'val' : 'val valt'} style={{ animationDelay: `${valt ?? 0}ms` }}>
        <div className="schuif">
          <div className="schijf">
            <Hoesbeeld plaat={plaat} />
          </div>
          <div className="hoes">
            <button
              type="button"
              className="voor"
              inert={omgedraaid}
              data-hoes={plaat.id}
              aria-label={`Draai de hoes van ${plaat.titel} om`}
              onClick={onDraaiOm}
            >
              <Hoesbeeld plaat={plaat} />
            </button>
            <div className="achter" inert={!omgedraaid} onClick={onDraaiOm}>
              <ul>
                {plaat.nummers.map((nummer, i) => (
                  <li key={i}>
                    <b>{nummer.positie}</b>
                    <span>{nummer.titel}</span>
                  </li>
                ))}
                {!plaat.nummers.length && <li>Geen nummers ingevuld</li>}
              </ul>
              <div className="achterknoppen">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDetails(plaat.id)
                  }}
                >
                  Meer
                </button>
                <button type="button">Draai terug</button>
              </div>
            </div>
          </div>
          <div className="waas" />
          {sticker && (
            <div className="sticker">
              <svg viewBox="-50 -50 100 100" aria-hidden="true">
                <polygon points={STER} />
              </svg>
              {sticker}
            </div>
          )}
        </div>
      </div>
    </article>
  )
})
