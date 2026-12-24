import { useEffect, useMemo, useState } from 'react'
import { kalenderdag } from './datum'
import { kleurenVanHoes } from './kleur'
import type { Opslag } from './opslag'
import type { Kopie } from './reservekopie'
import type { Collectie, Draaibeurt, Instellingen, Plaat, PlaatInvoer } from './types'

export type Acties = ReturnType<typeof maakActies>

type Bijwerken = (wijziging: (oud: Collectie) => Collectie) => void

/** Lukt het niet, dan krijgt de plaat vaste kleuren. */
const haalKleuren = async (hoes: Plaat['hoes']) => hoes && kleurenVanHoes(hoes).catch(() => undefined)

/** Elke actie schrijft eerst naar de opslag en werkt daarna pas het scherm bij. */
function maakActies(opslag: Opslag, bijwerken: Bijwerken) {
  async function bewaarInstellingen(instellingen: Instellingen) {
    await opslag.bewaarInstellingen(instellingen)
    bijwerken((oud) => ({ ...oud, instellingen }))
  }

  return {
    async voegToe(invoer: PlaatInvoer): Promise<Plaat> {
      const plaat: Plaat = {
        ...invoer,
        kleuren: await haalKleuren(invoer.hoes),
        id: crypto.randomUUID(),
        toegevoegdOp: new Date().toISOString(),
      }
      await opslag.voegToe(plaat)
      bijwerken((oud) => ({
        ...oud,
        platen: [...oud.platen, plaat],
        instellingen: { ...oud.instellingen, toegevoegdSindsKopie: oud.instellingen.toegevoegdSindsKopie + 1 },
      }))
      return plaat
    },

    async wijzig(oud: Plaat, invoer: PlaatInvoer) {
      const kleuren = invoer.hoes === oud.hoes ? oud.kleuren : await haalKleuren(invoer.hoes)
      const plaat: Plaat = { ...oud, ...invoer, kleuren }
      await opslag.wijzig(plaat)
      bijwerken((nu) => ({ ...nu, platen: nu.platen.map((p) => (p.id === plaat.id ? plaat : p)) }))
    },

    async verwijder(plaatId: string) {
      await opslag.verwijder(plaatId)
      bijwerken((oud) => ({
        ...oud,
        platen: oud.platen.filter((plaat) => plaat.id !== plaatId),
        draaibeurten: oud.draaibeurten.filter((beurt) => beurt.plaatId !== plaatId),
      }))
    },

    async draai(plaatId: string) {
      const datum = kalenderdag()
      const beurt: Draaibeurt = { id: `${plaatId}:${datum}`, plaatId, datum }
      await opslag.bewaarDraaibeurt(beurt)
      bijwerken((oud) => ({
        ...oud,
        draaibeurten: [...oud.draaibeurten.filter((ander) => ander.id !== beurt.id), beurt],
      }))
    },

    async verwijderDraaibeurt(id: string) {
      await opslag.verwijderDraaibeurt(id)
      bijwerken((oud) => ({ ...oud, draaibeurten: oud.draaibeurten.filter((beurt) => beurt.id !== id) }))
    },

    kopieGemaakt: () => bewaarInstellingen({ laatsteKopie: new Date().toISOString(), toegevoegdSindsKopie: 0 }),

    herinnerLater: (huidig: Instellingen) =>
      bewaarInstellingen({ ...huidig, herinneringWeggetikt: new Date().toISOString() }),

    async zetTerug({ platen, draaibeurten }: Kopie) {
      const nieuw: Collectie = {
        platen,
        draaibeurten,
        instellingen: { laatsteKopie: new Date().toISOString(), toegevoegdSindsKopie: 0 },
      }
      await opslag.vervangAlles(nieuw)
      bijwerken(() => nieuw)
    },
  }
}

export function useCollectie(opslag: Opslag) {
  const [collectie, setCollectie] = useState<Collectie>()
  const [laadfout, setLaadfout] = useState(false)

  useEffect(() => {
    opslag.alles().then(setCollectie, () => setLaadfout(true))
  }, [opslag])

  const acties = useMemo(
    () => maakActies(opslag, (wijziging) => setCollectie((oud) => oud && wijziging(oud))),
    [opslag],
  )
  return { collectie, laadfout, acties }
}
