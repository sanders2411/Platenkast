import { type DBSchema, type IDBPDatabase, openDB } from 'idb'
import type { Collectie, Draaibeurt, Instellingen, Plaat } from './types'

interface Schema extends DBSchema {
  platen: { key: string; value: Plaat }
  draaibeurten: { key: string; value: Draaibeurt; indexes: { plaatId: string } }
  instellingen: { key: string; value: Instellingen }
}

const SLEUTEL = 'instellingen'
const LEEG: Instellingen = { toegevoegdSindsKopie: 0 }

export type Opslag = ReturnType<typeof maakOpslag>

export function maakOpslag(naam = 'platenkast') {
  let verbinding: Promise<IDBPDatabase<Schema>> | undefined

  function open() {
    verbinding ??= openDB<Schema>(naam, 1, {
      upgrade(db) {
        db.createObjectStore('platen', { keyPath: 'id' })
        db.createObjectStore('draaibeurten', { keyPath: 'id' }).createIndex('plaatId', 'plaatId')
        db.createObjectStore('instellingen')
      },
      // iOS kan de verbinding verbreken als de app op de achtergrond staat.
      terminated() {
        verbinding = undefined
      },
    }).catch((fout) => {
      verbinding = undefined
      throw fout
    })
    return verbinding
  }

  return {
    async alles(): Promise<Collectie> {
      const tx = (await open()).transaction(['platen', 'draaibeurten', 'instellingen'])
      const [platen, draaibeurten, instellingen] = await Promise.all([
        tx.objectStore('platen').getAll(),
        tx.objectStore('draaibeurten').getAll(),
        tx.objectStore('instellingen').get(SLEUTEL),
      ])
      return { platen, draaibeurten, instellingen: instellingen ?? LEEG }
    },

    async voegToe(plaat: Plaat): Promise<void> {
      const tx = (await open()).transaction(['platen', 'instellingen'], 'readwrite')
      const winkel = tx.objectStore('instellingen')
      const nu = (await winkel.get(SLEUTEL)) ?? LEEG
      await Promise.all([
        tx.objectStore('platen').add(plaat),
        winkel.put({ ...nu, toegevoegdSindsKopie: nu.toegevoegdSindsKopie + 1 }, SLEUTEL),
        tx.done,
      ])
    },

    async wijzig(plaat: Plaat): Promise<void> {
      await (await open()).put('platen', plaat)
    },

    /** Verwijdert de plaat en al zijn draaibeurten. */
    async verwijder(plaatId: string): Promise<void> {
      const tx = (await open()).transaction(['platen', 'draaibeurten'], 'readwrite')
      const beurten = tx.objectStore('draaibeurten')
      const ids = await beurten.index('plaatId').getAllKeys(plaatId)
      await Promise.all([tx.objectStore('platen').delete(plaatId), ...ids.map((id) => beurten.delete(id)), tx.done])
    },

    async bewaarDraaibeurt(beurt: Draaibeurt): Promise<void> {
      await (await open()).put('draaibeurten', beurt)
    },

    async verwijderDraaibeurt(id: string): Promise<void> {
      await (await open()).delete('draaibeurten', id)
    },

    async bewaarInstellingen(instellingen: Instellingen): Promise<void> {
      await (await open()).put('instellingen', instellingen, SLEUTEL)
    },

    /** Vervangt alles in één transactie: mislukt er iets, dan blijft het oude staan. */
    async vervangAlles({ platen, draaibeurten, instellingen }: Collectie): Promise<void> {
      const tx = (await open()).transaction(['platen', 'draaibeurten', 'instellingen'], 'readwrite')
      tx.done.catch(() => {})
      try {
        await Promise.all([tx.objectStore('platen').clear(), tx.objectStore('draaibeurten').clear()])
        for (const plaat of platen) await tx.objectStore('platen').put(plaat)
        for (const beurt of draaibeurten) await tx.objectStore('draaibeurten').put(beurt)
        await tx.objectStore('instellingen').put(instellingen, SLEUTEL)
        await tx.done
      } catch (fout) {
        try {
          tx.abort()
        } catch {
          // De transactie was al afgebroken.
        }
        throw fout
      }
    },
  }
}
