import { useLayoutEffect, useRef } from 'react'

const HOOGTE = 64
const GROOTST = 76
const KLEINST = 34

/** Kiest de letterbreedte waarbij de titel precies het scherm vult: korte titels breed, lange titels smal. */
function pasToe(element: HTMLElement) {
  const ruimte = element.parentElement!.clientWidth
  if (!ruimte) return
  element.classList.remove('lang')
  element.style.animation = 'none'
  element.style.width = 'max-content'
  element.style.fontSize = `${HOOGTE}px`
  const breedteBij = (rek: number) => {
    element.style.fontStretch = `${rek}%`
    return element.getBoundingClientRect().width
  }
  let smal = 50
  let breed = 150
  for (let i = 0; i < 7; i++) {
    const midden = (smal + breed) / 2
    if (breedteBij(midden) > ruimte) breed = midden
    else smal = midden
  }
  const maat = Math.min(GROOTST, (HOOGTE * ruimte * 0.995) / breedteBij(smal))
  element.style.fontSize = `${maat}px`
  if (maat < KLEINST) {
    element.classList.add('lang')
    element.style.fontSize = element.style.fontStretch = ''
  }
  element.style.width = element.style.animation = ''
}

export function Titel({ children }: { children: string }) {
  const kop = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const element = kop.current!
    pasToe(element)
    let actief = true
    document.fonts?.ready.then(() => actief && pasToe(element))
    const opnieuw = () => pasToe(element)
    addEventListener('resize', opnieuw)
    return () => {
      actief = false
      removeEventListener('resize', opnieuw)
    }
  }, [children])

  return (
    <h1 ref={kop} className="titel">
      {children}
    </h1>
  )
}
