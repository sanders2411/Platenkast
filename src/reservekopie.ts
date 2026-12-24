import type { Draaibeurt, Hoes, Instellingen, Kleuren, Nummer, Plaat } from './types'

const VERSIE = 1
const DAG = 24 * 60 * 60 * 1000

export interface Kopie {
  gemaaktOp: string
  platen: Plaat[]
  draaibeurten: Draaibeurt[]
}

/** De melding is bedoeld om aan de gebruiker te tonen. */
export class KopieFout extends Error {}

function naarBase64(gegevens: ArrayBuffer): string {
  const bytes = new Uint8Array(gegevens)
  let tekst = ''
  // In stukken: te veel argumenten tegelijk laat fromCharCode vastlopen.
  for (let i = 0; i < bytes.length; i += 0x8000) tekst += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(tekst)
}

function vanBase64(tekst: string): ArrayBuffer {
  return Uint8Array.from(atob(tekst), (teken) => teken.charCodeAt(0)).buffer
}

export function maakKopie(platen: Plaat[], draaibeurten: Draaibeurt[], nu: Date): string {
  return JSON.stringify({
    app: 'platenkast',
    versie: VERSIE,
    gemaaktOp: nu.toISOString(),
    platen: platen.map(({ hoes, ...rest }) => ({
      ...rest,
      hoes: hoes && { type: hoes.type, base64: naarBase64(hoes.gegevens) },
    })),
    draaibeurten,
  })
}

type Ruw = Record<string, unknown>

function eis(voorwaarde: unknown): asserts voorwaarde {
  if (!voorwaarde) throw new KopieFout('Dit bestand is geen geldige reservekopie van Platenkast.')
}

function alsObject(waarde: unknown): Ruw {
  eis(typeof waarde === 'object' && waarde !== null)
  return waarde as Ruw
}

function alsTekst(waarde: unknown): string {
  eis(typeof waarde === 'string')
  return waarde
}

function alsLijst(waarde: unknown): unknown[] {
  eis(Array.isArray(waarde))
  return waarde
}

function alsTijdstip(waarde: unknown): string {
  const tekst = alsTekst(waarde)
  eis(!Number.isNaN(Date.parse(tekst)))
  return tekst
}

function leesHoes(waarde: unknown): Hoes {
  const ruw = alsObject(waarde)
  const base64 = alsTekst(ruw.base64)
  try {
    return { type: alsTekst(ruw.type), gegevens: vanBase64(base64) }
  } catch {
    return eis(false) as never
  }
}

function leesKleuren(waarde: unknown): Kleuren {
  const ruw = alsObject(waarde)
  const hex = (kleur: unknown) => {
    const tekst = alsTekst(kleur)
    eis(/^#[0-9a-f]{6}$/i.test(tekst))
    return tekst
  }
  return { veld: hex(ruw.veld), inkt: hex(ruw.inkt), vinyl: hex(ruw.vinyl) }
}

function leesNummer(waarde: unknown): Nummer {
  const ruw = alsObject(waarde)
  return { positie: alsTekst(ruw.positie), titel: alsTekst(ruw.titel) }
}

function leesPlaat(waarde: unknown): Plaat {
  const ruw = alsObject(waarde)
  eis(ruw.jaar === undefined || typeof ruw.jaar === 'number')
  return {
    id: alsTekst(ruw.id),
    artiest: alsTekst(ruw.artiest),
    titel: alsTekst(ruw.titel),
    jaar: ruw.jaar,
    nummers: alsLijst(ruw.nummers).map(leesNummer),
    labels: alsLijst(ruw.labels).map(alsTekst),
    hoes: ruw.hoes === undefined ? undefined : leesHoes(ruw.hoes),
    kleuren: ruw.kleuren === undefined ? undefined : leesKleuren(ruw.kleuren),
    musicbrainzId: ruw.musicbrainzId === undefined ? undefined : alsTekst(ruw.musicbrainzId),
    toegevoegdOp: alsTijdstip(ruw.toegevoegdOp),
  }
}

function leesDraaibeurt(waarde: unknown): Draaibeurt {
  const ruw = alsObject(waarde)
  const datum = alsTekst(ruw.datum)
  eis(/^\d{4}-\d{2}-\d{2}$/.test(datum))
  return { id: alsTekst(ruw.id), plaatId: alsTekst(ruw.plaatId), datum }
}

/** Controleert het hele bestand. Gooit een KopieFout als er iets niet klopt. */
export function leesKopie(tekst: string): Kopie {
  let inhoud: unknown
  try {
    inhoud = JSON.parse(tekst)
  } catch {
    eis(false)
  }
  const ruw = alsObject(inhoud)
  eis(ruw.app === 'platenkast' && typeof ruw.versie === 'number')
  if (ruw.versie > VERSIE) {
    throw new KopieFout(
      'Deze reservekopie komt uit een nieuwere versie van de app. Sluit de app, open hem opnieuw en probeer het nog eens.',
    )
  }
  return {
    gemaaktOp: alsTijdstip(ruw.gemaaktOp),
    platen: alsLijst(ruw.platen).map(leesPlaat),
    draaibeurten: alsLijst(ruw.draaibeurten).map(leesDraaibeurt),
  }
}

export function herinneringNodig(instellingen: Instellingen, platen: Plaat[], nu: Date): boolean {
  if (!platen.length) return false
  const dagenGeleden = (moment: string) => (nu.getTime() - Date.parse(moment)) / DAG
  const { herinneringWeggetikt, laatsteKopie, toegevoegdSindsKopie } = instellingen
  if (herinneringWeggetikt && dagenGeleden(herinneringWeggetikt) < 7) return false
  if (toegevoegdSindsKopie >= 10) return true
  const eerstePlaat = platen.map((plaat) => plaat.toegevoegdOp).sort()[0]
  return dagenGeleden(laatsteKopie ?? eerstePlaat) >= 30
}
