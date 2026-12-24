import { kleurenVoor } from '../kleur'
import type { Hoes, Plaat } from '../types'

const adressen = new WeakMap<Hoes, string>()

/** Eén adres per hoes, zodat bak en muur dezelfde afbeelding delen en niets knippert. */
function hoesadres(hoes: Hoes): string {
  let adres = adressen.get(hoes)
  if (!adres) {
    adres = URL.createObjectURL(new Blob([hoes.gegevens], { type: hoes.type }))
    adressen.set(hoes, adres)
  }
  return adres
}

export function Hoesbeeld({ plaat }: { plaat: Pick<Plaat, 'hoes' | 'artiest' | 'titel' | 'kleuren'> }) {
  const { hoes, artiest, titel } = plaat
  if (hoes)
    return <img className="beeld" src={hoesadres(hoes)} alt={`Hoes van ${titel} van ${artiest}`} draggable={false} />
  const { inkt, veld, vinyl } = kleurenVoor(plaat)
  return (
    <span className="beeld neutraal" style={{ background: inkt, color: veld }}>
      <i style={{ background: vinyl }} />
      <strong>{titel}</strong>
      <span>{artiest}</span>
    </span>
  )
}
