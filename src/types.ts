export interface Nummer {
  /** Positie op de plaat, bijvoorbeeld "A1". Mag leeg zijn. */
  positie: string
  titel: string
}

/** Afbeelding als kale bytes: Safari bewaart die betrouwbaarder dan een Blob. */
export interface Hoes {
  type: string
  gegevens: ArrayBuffer
}

/** Hexkleuren (#rrggbb) waarmee het scherm meekleurt met de hoes. */
export interface Kleuren {
  veld: string
  inkt: string
  vinyl: string
}

export interface Plaat {
  id: string
  artiest: string
  titel: string
  jaar?: number
  nummers: Nummer[]
  labels: string[]
  hoes?: Hoes
  /** Uit de hoes gehaald. Ontbreekt als er geen hoes is. */
  kleuren?: Kleuren
  musicbrainzId?: string
  /** ISO-tijdstip. */
  toegevoegdOp: string
}

export type PlaatInvoer = Omit<Plaat, 'id' | 'toegevoegdOp' | 'kleuren'>

export interface Draaibeurt {
  /** `${plaatId}:${datum}`, zodat een plaat hooguit één keer per dag telt. */
  id: string
  plaatId: string
  /** Lokale kalenderdag, JJJJ-MM-DD. */
  datum: string
}

export interface Instellingen {
  laatsteKopie?: string
  toegevoegdSindsKopie: number
  herinneringWeggetikt?: string
}

export interface Collectie {
  platen: Plaat[]
  draaibeurten: Draaibeurt[]
  instellingen: Instellingen
}
