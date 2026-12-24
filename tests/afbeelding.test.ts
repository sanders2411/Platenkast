import { expect, test } from 'vitest'
import { passendeMaat } from '../src/afbeelding'

test('verkleint tot 1000 pixels en behoudt de verhouding', () => {
  expect(passendeMaat(4000, 3000)).toEqual({ breedte: 1000, hoogte: 750 })
  expect(passendeMaat(1500, 3000)).toEqual({ breedte: 500, hoogte: 1000 })
})

test('vergroot nooit', () => {
  expect(passendeMaat(500, 400)).toEqual({ breedte: 500, hoogte: 400 })
})
