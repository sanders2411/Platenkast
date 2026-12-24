// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { deelBestand } from '../src/delen'

const bestand = new File(['x'], 'kopie.json')

function nepDeelmenu(share: () => Promise<void>) {
  Object.assign(navigator, { canShare: () => true, share })
}

afterEach(() => {
  Object.assign(navigator, { canShare: undefined, share: undefined })
  vi.restoreAllMocks()
})

test('gedeeld telt, geannuleerd niet', async () => {
  nepDeelmenu(async () => {})
  expect(await deelBestand(bestand)).toBe(true)
  nepDeelmenu(async () => {
    throw new DOMException('', 'AbortError')
  })
  expect(await deelBestand(bestand)).toBe(false)
})

test('een andere fout komt door', async () => {
  nepDeelmenu(async () => {
    throw new DOMException('', 'NotAllowedError')
  })
  await expect(deelBestand(bestand)).rejects.toThrow()
})
