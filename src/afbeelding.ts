import type { Hoes } from './types'

const MAXIMUM = 1000

export function passendeMaat(breedte: number, hoogte: number, maximum = MAXIMUM) {
  const factor = Math.min(1, maximum / Math.max(breedte, hoogte))
  return { breedte: Math.round(breedte * factor), hoogte: Math.round(hoogte * factor) }
}

/** Maakt van een foto een hoes van hooguit 1000 pixels breed of hoog. */
export async function verklein(bestand: Blob): Promise<Hoes> {
  const beeld = await createImageBitmap(bestand)
  const { breedte, hoogte } = passendeMaat(beeld.width, beeld.height)
  const doek = document.createElement('canvas')
  doek.width = breedte
  doek.height = hoogte
  doek.getContext('2d')!.drawImage(beeld, 0, 0, breedte, hoogte)
  beeld.close()
  const jpeg = await new Promise<Blob | null>((klaar) => doek.toBlob(klaar, 'image/jpeg', 0.85))
  if (!jpeg) throw new Error('De foto kon niet worden omgezet.')
  return { type: 'image/jpeg', gegevens: await jpeg.arrayBuffer() }
}
