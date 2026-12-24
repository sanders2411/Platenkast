import { expect, test } from 'vitest'
import { staatOpBeginscherm } from '../src/installatie'

const venster = (standalone: boolean | undefined, matches: boolean) =>
  ({ navigator: { standalone }, matchMedia: () => ({ matches }) }) as unknown as Window

test('herkent de app op het beginscherm', () => {
  expect(staatOpBeginscherm(venster(true, false))).toBe(true)
  expect(staatOpBeginscherm(venster(undefined, true))).toBe(true)
  expect(staatOpBeginscherm(venster(false, false))).toBe(false)
})
