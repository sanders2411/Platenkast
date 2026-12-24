import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { stickertekst } from '../datum'
import { kleurenVoor } from '../kleur'
import type { Plaat } from '../types'
import { Kaart } from './Kaart'

export interface Bakbediening {
  /** Bladert zichtbaar langs de hoezen naar deze plek. */
  rolNaar(plek: number, omweg?: boolean): void
}

interface Props {
  ref: Ref<Bakbediening>
  platen: Plaat[]
  plek: number
  laatst: Map<string, string>
  vandaag: string
  valt: boolean
  onPlek(plek: number): void
  onDetails(plaatId: string): void
}

const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const klem = (waarde: number, hoogste: number) => Math.max(0, Math.min(hoogste, waarde))

/**
 * De platenbak. Een onzichtbare scroller zorgt voor het vegen; de hoezen liggen vast in beeld
 * en krijgen hun plaats uit de scrollstand.
 */
export function Bak({ ref, platen, plek, laatst, vandaag, valt, onPlek, onDetails }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const stapel = useRef<HTMLDivElement>(null)
  const vlak = useRef<HTMLDivElement>(null)
  const volgendVlak = useRef<HTMLDivElement>(null)
  const huidig = useRef(plek)
  const rol = useRef(0)
  const rolt = useRef(false)
  const laatsteMelding = useRef(0)
  const [om, setOm] = useState<string>()
  huidig.current = plek

  const teken = useCallback(() => {
    const { scrollLeft, clientWidth } = scroller.current!
    if (!clientWidth) return
    const stand = scrollLeft / clientWidth
    for (const [i, kaart] of [...stapel.current!.children].entries()) {
      const stijl = (kaart as HTMLElement).style
      const afstand = i - stand
      // Ver weg helemaal weglaten: dat houdt het vlot bij een grote collectie.
      stijl.display = afstand < -3 || afstand > 6 ? 'none' : ''
      const uitBeeld = afstand < -1.05 || afstand > 4
      stijl.visibility = uitBeeld ? 'hidden' : 'visible'
      if (uitBeeld) continue
      stijl.transform =
        afstand < 0
          ? `translateX(${afstand * 112}cqw) translateY(${-afstand * 5}%) rotate(${afstand * 11}deg)`
          : `translateY(${-afstand * 8.5}%) scale(${1 - afstand * 0.08})`
      stijl.opacity = String(afstand > 3 ? 4 - afstand : 1)
      stijl.setProperty('--waas', String(klem(afstand * 0.2, 0.62)))
    }
    // De kleur van de volgende plaat veegt schuin mee met de vinger.
    const hoogste = platen.length - 1
    const links = klem(Math.floor(stand), hoogste)
    vlak.current!.style.background = kleurenVoor(platen[links]).veld
    volgendVlak.current!.style.background = kleurenVoor(platen[klem(links + 1, hoogste)]).veld
    volgendVlak.current!.style.transform = `translateX(${(1 - klem(stand - links, 1)) * 115}%) skewX(-9deg)`
    const nieuw = klem(Math.round(stand), hoogste)
    if (nieuw === huidig.current) return
    // Tijdens het rollen hoeft de titel niet elke hoes bij te houden.
    if (rolt.current && performance.now() - laatsteMelding.current < 140) return
    laatsteMelding.current = performance.now()
    onPlek(nieuw)
  }, [platen, onPlek])

  // Bij een nieuwe rij platen, of een ander schermformaat, staat de juiste plaat meteen goed.
  useLayoutEffect(() => {
    let breedte = 0
    const zetGoed = () => {
      const { clientWidth } = scroller.current!
      // De kijker meldt zich ook meteen na het starten; dan zou hij een vroege veeg terugdraaien.
      if (clientWidth === breedte) return
      breedte = clientWidth
      scroller.current!.scrollLeft = huidig.current * breedte
      teken()
    }
    zetGoed()
    setOm(undefined)
    const kijker = new ResizeObserver(zetGoed)
    kijker.observe(scroller.current!)
    return () => {
      rol.current++
      rolt.current = false
      document.body.classList.remove('rolt')
      kijker.disconnect()
    }
  }, [teken])

  useEffect(() => setOm(undefined), [plek])

  function stopRol() {
    if (!rolt.current) return
    rol.current++
    rolt.current = false
    document.body.classList.remove('rolt')
    teken()
    scroller.current!.style.scrollSnapType = ''
  }

  function rolNaar(doel: number, omweg = false) {
    const element = scroller.current!
    const breedte = element.clientWidth
    const nummer = ++rol.current
    if (rustig()) {
      element.scrollLeft = doel * breedte
      return
    }
    const laatste = platen.length - 1
    const start = element.scrollLeft / breedte
    // Eerst een stuk de andere kant op, dan afremmen bij het doel.
    const keerpunt = klem(start < laatste / 2 ? Math.max(start, doel) + 6 : Math.min(start, doel) - 6, laatste)
    const doelen = omweg ? [keerpunt, doel] : [doel]
    let van = start
    let begin = performance.now()
    element.style.scrollSnapType = 'none'
    rolt.current = true
    document.body.classList.add('rolt')

    function stap(nu: number) {
      if (nummer !== rol.current) return
      const naar = doelen[0]
      const eindstuk = doelen.length === 1
      const duur = Math.min(eindstuk ? 1600 : 800, 220 + Math.abs(naar - van) * (eindstuk ? 190 : 80))
      const deel = klem((nu - begin) / duur, 1)
      const verloop = eindstuk ? 1 - (1 - deel) ** 3 : deel * deel * (3 - 2 * deel)
      element.scrollLeft = (van + (naar - van) * verloop) * breedte
      if (deel === 1) {
        if (eindstuk) return stopRol()
        doelen.shift()
        van = naar
        begin = nu
      }
      requestAnimationFrame(stap)
    }
    requestAnimationFrame(stap)
  }
  useImperativeHandle(ref, () => ({ rolNaar }))

  const draaiOm = useCallback(() => setOm((oud) => (oud ? undefined : platen[huidig.current]?.id)), [platen])

  return (
    <>
      <div className="vlak" ref={vlak} />
      <div className="vlak volgend" ref={volgendVlak} />
      <div
        className="bak"
        ref={scroller}
        tabIndex={0}
        role="group"
        aria-label="Platenbak. Veeg of gebruik de pijltjes."
        onScroll={teken}
        onPointerDown={stopRol}
        onKeyDown={(e) => {
          const richting = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
          if (!richting) return
          e.preventDefault()
          rolNaar(klem(plek + richting, platen.length - 1))
        }}
      >
        <div className="baan" style={{ width: `${platen.length * 100}cqw` }}>
          {platen.map((plaat, i) => (
            <i key={plaat.id} style={{ left: `${i * 100}cqw` }} />
          ))}
          <div className="stapel" ref={stapel}>
            {platen.map((plaat, i) => (
              <Kaart
                key={plaat.id}
                plaat={plaat}
                laag={platen.length - i}
                valt={valt && i >= plek && i <= plek + 4 ? (i - plek) * 60 : undefined}
                vooraan={i === plek}
                omgedraaid={om === plaat.id}
                draaitNu={laatst.get(plaat.id) === vandaag}
                sticker={Math.abs(i - plek) <= 3 ? stickertekst(laatst.get(plaat.id), plaat.toegevoegdOp) : undefined}
                onDraaiOm={draaiOm}
                onDetails={onDetails}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
