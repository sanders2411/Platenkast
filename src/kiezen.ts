import type { Draaibeurt, Plaat } from './types'

export type Volgorde = 'artiest' | 'langNietGedraaid'

/** Per plaat-id de laatste draaidatum. Nooit gedraaide platen ontbreken. */
export function laatstGedraaid(draaibeurten: Draaibeurt[]): Map<string, string> {
  const laatst = new Map<string, string>()
  for (const { plaatId, datum } of draaibeurten) {
    const bekend = laatst.get(plaatId)
    if (!bekend || datum > bekend) laatst.set(plaatId, datum)
  }
  return laatst
}

export function normaliseerLabels(labels: string[]): string[] {
  return [...new Set(labels.map((label) => label.trim().toLowerCase()).filter(Boolean))]
}

export function alleLabels(platen: Plaat[]): string[] {
  return [...new Set(platen.flatMap((plaat) => plaat.labels))].sort((a, b) => a.localeCompare(b, 'nl'))
}

/** Alleen platen die álle gekozen labels hebben. */
export function filterOpLabels(platen: Plaat[], gekozen: string[]): Plaat[] {
  return platen.filter((plaat) => gekozen.every((label) => plaat.labels.includes(label)))
}

function sorteernaam(artiest: string): string {
  return artiest.trim().replace(/^(the|de|het)\s+/i, '')
}

function opArtiest(a: Plaat, b: Plaat): number {
  return (
    sorteernaam(a.artiest).localeCompare(sorteernaam(b.artiest), 'nl', { sensitivity: 'base' }) ||
    (a.jaar ?? 9999) - (b.jaar ?? 9999) ||
    a.titel.localeCompare(b.titel, 'nl')
  )
}

export function sorteer(platen: Plaat[], volgorde: Volgorde, laatst: Map<string, string>): Plaat[] {
  if (volgorde === 'artiest') return [...platen].sort(opArtiest)
  return [...platen].sort((a, b) => {
    // Nooit gedraaid is een lege tekst en komt dus vóór elke datum.
    const datumA = laatst.get(a.id) ?? ''
    const datumB = laatst.get(b.id) ?? ''
    if (datumA !== datumB) return datumA < datumB ? -1 : 1
    return a.toegevoegdOp < b.toegevoegdOp ? -1 : a.toegevoegdOp > b.toegevoegdOp ? 1 : 0
  })
}

/** Een willekeurige id, nooit de huidige. Undefined als er niets anders is. */
export function kiesWillekeurig(
  ids: string[],
  huidigeId: string | undefined,
  toeval: () => number = Math.random,
): string | undefined {
  const kandidaten = ids.filter((id) => id !== huidigeId)
  return kandidaten[Math.floor(toeval() * kandidaten.length)]
}

export function isDubbel(platen: Plaat[], artiest: string, titel: string): boolean {
  const sleutel = (a: string, t: string) => `${a.trim()}\n${t.trim()}`.toLowerCase()
  return platen.some((plaat) => sleutel(plaat.artiest, plaat.titel) === sleutel(artiest, titel))
}
