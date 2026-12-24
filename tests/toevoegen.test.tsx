// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { CodeFout, type Discogs } from '../src/discogs'
import type { Muziekdatabase } from '../src/muziekdatabase'
import { Toevoegen } from '../src/schermen/Toevoegen'
import type { Plaat } from '../src/types'
import { hoes, maakPlaat } from './hulp'

const album = { musicbrainzId: 'rg1', artiest: 'Miles Davis', titel: 'Kind of Blue', jaar: 1959, soort: 'Album' }

function toon(
  velden: Partial<Muziekdatabase> = {},
  platen: Plaat[] = [],
  onOpslaan = vi.fn(async () => {}),
  metDiscogs: Partial<Discogs> = {},
) {
  const database: Muziekdatabase = {
    zoek: async () => [album],
    haalNummers: async () => [{ positie: 'A1', titel: 'So What' }],
    haalGenre: async () => 'modal jazz',
    haalHoes: async () => hoes(1),
    ...velden,
  }
  const discogs: Discogs = {
    ingesteld: () => false,
    stelIn: async () => {},
    zetUit: () => {},
    zoek: async () => [{ discogsId: 7, artiest: 'Lokale Band', titel: 'Eigen Beheer', jaar: 1979 }],
    haalPlaat: async () => ({
      artiest: 'Lokale Band',
      titel: 'Eigen Beheer',
      genre: 'punk',
      nummers: [{ positie: 'A1', titel: 'Herrie' }],
    }),
    ...metDiscogs,
  }
  render(<Toevoegen platen={platen} database={database} discogs={discogs} onOpslaan={onOpslaan} />)
  return onOpslaan
}

const knop = (naam: string | RegExp) => screen.getByRole('button', { name: naam })

async function zoek() {
  await userEvent.type(screen.getByLabelText('Artiest of album'), 'kind of blue')
  await userEvent.click(knop('Zoeken'))
}

async function vulZelfIn(artiest: string, titel: string) {
  await userEvent.click(knop('Zelf invoeren'))
  await userEvent.type(screen.getByLabelText('Artiest'), artiest)
  await userEvent.type(screen.getByLabelText('Titel'), titel)
}

beforeEach(() => {
  // jsdom kent geen adressen voor afbeeldingen in het geheugen.
  Object.assign(URL, { createObjectURL: () => 'blob:hoes', revokeObjectURL: () => {} })
})
afterEach(cleanup)

test('zoeken, kiezen, genre overnemen en opslaan', async () => {
  const onOpslaan = toon()
  await zoek()
  await userEvent.click(await screen.findByRole('button', { name: /Kind of Blue/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'modal jazz' }))
  await userEvent.type(screen.getByLabelText('Nieuw label'), 'Rustig{Enter}')
  await userEvent.click(knop('Opslaan'))
  expect(onOpslaan).toHaveBeenCalledWith({
    artiest: 'Miles Davis',
    titel: 'Kind of Blue',
    jaar: 1959,
    nummers: [{ positie: 'A1', titel: 'So What' }],
    labels: ['modal jazz', 'rustig'],
    hoes: hoes(1),
    musicbrainzId: 'rg1',
  })
})

test('een genrevoorstel wordt niet vanzelf een label', async () => {
  const onOpslaan = toon()
  await zoek()
  await userEvent.click(await screen.findByRole('button', { name: /Kind of Blue/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Opslaan' }))
  expect(onOpslaan).toHaveBeenCalledWith(expect.objectContaining({ labels: [] }))
})

test('mislukt zoeken biedt opnieuw proberen en zelf invoeren', async () => {
  const zoekFunctie = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([album])
  toon({ zoek: zoekFunctie })
  await zoek()
  expect((await screen.findByRole('alert')).textContent).toContain('Zoeken is niet gelukt')
  expect(knop('Zelf invoeren')).toBeTruthy()
  await userEvent.click(knop('Opnieuw proberen'))
  expect(await screen.findByRole('button', { name: /Kind of Blue/ })).toBeTruthy()
})

test('geen resultaten geeft een melding', async () => {
  toon({ zoek: async () => [] })
  await zoek()
  expect(await screen.findByText(/Niets gevonden/)).toBeTruthy()
})

test('zonder nummers en hoes is de plaat toch op te slaan', async () => {
  const mislukt = async () => {
    throw new Error('storing')
  }
  const onOpslaan = toon({ haalNummers: mislukt, haalHoes: mislukt, haalGenre: mislukt })
  await zoek()
  await userEvent.click(await screen.findByRole('button', { name: /Kind of Blue/ }))
  expect(await screen.findByText(/de nummers en de hoes is niet gelukt/)).toBeTruthy()
  await userEvent.click(knop('Opslaan'))
  expect(onOpslaan).toHaveBeenCalledWith(expect.objectContaining({ nummers: [], hoes: undefined }))
})

test('artiest en titel zijn verplicht en het jaar heeft vier cijfers', async () => {
  const onOpslaan = toon()
  await userEvent.click(knop('Zelf invoeren'))
  await userEvent.click(knop('Opslaan'))
  expect(screen.getByRole('alert').textContent).toContain('artiest en een titel')
  await userEvent.type(screen.getByLabelText('Artiest'), 'X')
  await userEvent.type(screen.getByLabelText('Titel'), 'Y')
  await userEvent.type(screen.getByLabelText('Jaar'), '59')
  await userEvent.click(knop('Opslaan'))
  expect(screen.getByRole('alert').textContent).toContain('vier cijfers')
  expect(onOpslaan).not.toHaveBeenCalled()
})

test('een dubbele plaat wordt gemeld en kan toch worden opgeslagen', async () => {
  const onOpslaan = toon({}, [maakPlaat({ artiest: 'Nina Simone', titel: 'Pastel Blues' })])
  await vulZelfIn('nina simone', 'pastel blues')
  await userEvent.click(knop('Opslaan'))
  expect(screen.getByRole('alert').textContent).toContain('Je hebt al een plaat')
  expect(onOpslaan).not.toHaveBeenCalled()
  await userEvent.click(knop('Toch opslaan'))
  expect(onOpslaan).toHaveBeenCalledOnce()
})

test('mislukt opslaan houdt het ingevulde in beeld', async () => {
  toon({}, [], vi.fn().mockRejectedValue(new Error('vol')))
  await vulZelfIn('Nina Simone', 'Pastel Blues')
  await userEvent.click(knop('Opslaan'))
  expect((await screen.findByRole('alert')).textContent).toContain('Opslaan is niet gelukt')
  expect(screen.getByLabelText<HTMLInputElement>('Titel').value).toBe('Pastel Blues')
})

test('nummers zijn op te halen bij een zelf ingevoerde plaat', async () => {
  const onOpslaan = toon()
  await vulZelfIn('miles davis', 'kind of blue')
  await userEvent.click(knop('Nummers ophalen'))
  expect((await screen.findByLabelText<HTMLInputElement>('Titel van nummer 1')).value).toBe('So What')
  expect(screen.queryByRole('button', { name: 'Nummers ophalen' })).toBeNull()
  await userEvent.click(knop('Opslaan'))
  expect(onOpslaan).toHaveBeenCalledWith(expect.objectContaining({ nummers: [{ positie: 'A1', titel: 'So What' }] }))
})

test('niet gevonden nummers en een storing krijgen elk een eigen melding', async () => {
  const haalNummers = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('storing'))
  toon({ haalNummers })
  await vulZelfIn('Miles Davis', 'Kind of Blue')
  await userEvent.click(knop('Nummers ophalen'))
  expect((await screen.findByRole('alert')).textContent).toContain('Geen nummers gevonden')
  await userEvent.click(knop('Nummers ophalen'))
  await vi.waitFor(() => expect(screen.getByRole('alert').textContent).toContain('niet gelukt'))
})

const aan = { ingesteld: () => true }

test('vindt MusicBrainz niets, dan zoekt de app vanzelf in Discogs', async () => {
  const onOpslaan = toon({ zoek: async () => [] }, [], undefined, aan)
  await zoek()
  await userEvent.click(await screen.findByRole('button', { name: /Eigen Beheer/ }))
  expect(await screen.findByText(/zelf een foto van de hoes/)).toBeTruthy()
  await userEvent.click(knop('Opslaan'))
  expect(onOpslaan).toHaveBeenCalledWith(
    expect.objectContaining({ artiest: 'Lokale Band', jaar: 1979, nummers: [{ positie: 'A1', titel: 'Herrie' }] }),
  )
})

test('heeft MusicBrainz wel iets, dan is Discogs een extra knop', async () => {
  toon({}, [], undefined, aan)
  await zoek()
  await screen.findByRole('button', { name: /Kind of Blue/ })
  expect(screen.queryByRole('button', { name: /Eigen Beheer/ })).toBeNull()
  await userEvent.click(knop('Zoek ook in Discogs'))
  expect(await screen.findByRole('button', { name: /Eigen Beheer/ })).toBeTruthy()
  expect(screen.getByText('Data provided by Discogs')).toBeTruthy()
})

test('zonder code verwijst de app naar Instellingen en vraagt Discogs niets', async () => {
  const zoekDiscogs = vi.fn()
  toon({ zoek: async () => [] }, [], undefined, { zoek: zoekDiscogs })
  await zoek()
  expect(await screen.findByText(/Zet bij Instellingen Discogs aan/)).toBeTruthy()
  expect(zoekDiscogs).not.toHaveBeenCalled()
})

test('een geweigerde code geeft een eigen melding', async () => {
  const weiger = async () => {
    throw new CodeFout('nee')
  }
  toon({ zoek: async () => [] }, [], undefined, { ...aan, zoek: weiger })
  await zoek()
  expect((await screen.findByRole('alert')).textContent).toContain('accepteert je code niet')
})
