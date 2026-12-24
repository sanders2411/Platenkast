import type { Plaat } from '../src/types'

let teller = 0

export function maakPlaat(velden: Partial<Plaat> = {}): Plaat {
  teller += 1
  return {
    id: `p${teller}`,
    artiest: 'Miles Davis',
    titel: `Album ${teller}`,
    nummers: [],
    labels: [],
    toegevoegdOp: '2026-01-01T12:00:00.000Z',
    ...velden,
  }
}

export const beurt = (plaatId: string, datum: string) => ({ id: `${plaatId}:${datum}`, plaatId, datum })

export const hoes = (...bytes: number[]) => ({ type: 'image/jpeg', gegevens: new Uint8Array(bytes).buffer })
