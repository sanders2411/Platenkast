import { flushSync } from 'react-dom'

/** Geeft elke hoes in beeld een naam, zodat de browser hem van de oude naar de nieuwe plek laat vliegen. */
function geefNamen(): () => void {
  const hoezen = [...document.querySelectorAll<HTMLElement>('[data-hoes]')].filter((hoes) => {
    const { top, bottom, left, right } = hoes.getBoundingClientRect()
    return (
      hoes.checkVisibility({ visibilityProperty: true }) &&
      bottom > 0 &&
      top < innerHeight &&
      right > 0 &&
      left < innerWidth
    )
  })
  for (const hoes of hoezen) hoes.style.viewTransitionName = `hoes-${hoes.dataset.hoes}`
  return () => {
    for (const hoes of hoezen) hoes.style.viewTransitionName = ''
  }
}

/** Voert een wijziging van het scherm uit met vliegende hoezen, als de browser dat kan. */
export function metOvergang(wijzig: () => void): void {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    wijzig()
    return
  }
  let wis = geefNamen()
  const overgang = document.startViewTransition(async () => {
    wis()
    flushSync(wijzig)
    wis = geefNamen()
    // Hoezen die nog niet getekend zijn krijgen even de tijd.
    const beelden = [...document.querySelectorAll<HTMLImageElement>('[data-hoes] img')].slice(0, 12)
    await Promise.race([
      Promise.allSettled(beelden.map((beeld) => beeld.decode())),
      new Promise((klaar) => setTimeout(klaar, 250)),
    ])
  })
  overgang.finished.catch(() => {}).finally(() => wis())
}
