import type { Hoes, Kleuren, Plaat } from './types'

/** OKLCH: helderheid 0-1, verzadiging en tint in radialen. Hierin zijn kleuren eerlijk te vergelijken. */
interface Lch {
  l: number
  c: number
  h: number
}

type Rgb = [number, number, number]

const naarLineair = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const vanLineair = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function naarLch(rgb: Rgb): Lch {
  const [r, g, b] = rgb.map((v) => naarLineair(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: Math.atan2(bb, a) }
}

function naarHex({ l, c, h }: Lch): string {
  // Verlaagt de verzadiging tot de kleur op een scherm bestaat.
  for (let chroma = c; ; chroma = Math.max(0, chroma - 0.005)) {
    const a = chroma * Math.cos(h)
    const b = chroma * Math.sin(h)
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
    const rgb = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ]
    if (chroma > 0 && rgb.some((v) => v < -0.001 || v > 1.001)) continue
    return `#${rgb
      .map((v) =>
        Math.round(vanLineair(Math.min(1, Math.max(0, v))) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`
  }
}

function helderheid(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => naarLineair(parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrastverhouding volgens WCAG, van 1 tot 21. */
export function contrast(a: string, b: string): number {
  const [licht, donker] = [helderheid(a), helderheid(b)].sort((x, y) => y - x)
  return (licht + 0.05) / (donker + 0.05)
}

interface Groep extends Lch {
  aandeel: number
}

/** Voegt beeldpunten met ongeveer dezelfde kleur samen. */
function groepeer(punten: Uint8ClampedArray): Groep[] {
  const bakken = new Map<number, [number, number, number, number]>()
  for (let i = 0; i < punten.length; i += 4) {
    const [r, g, b] = [punten[i], punten[i + 1], punten[i + 2]]
    const sleutel = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bak = bakken.get(sleutel) ?? [0, 0, 0, 0]
    bakken.set(sleutel, [bak[0] + r, bak[1] + g, bak[2] + b, bak[3] + 1])
  }
  const totaal = punten.length / 4
  return [...bakken.values()]
    .map(([r, g, b, n]) => ({ ...naarLch([r / n, g / n, b / n]), aandeel: n / totaal }))
    .filter((groep) => groep.aandeel >= 0.01)
}

const tintverschil = (a: Lch, b: Lch) => Math.abs(Math.atan2(Math.sin(a.h - b.h), Math.cos(a.h - b.h)))
const KLEURLOOS = 0.045

/**
 * Grond: een levendige kleur die op de hoes voorkomt, liever niet de hoofdkleur, zodat de hoes loskomt van het scherm.
 * Inkt: heel donker of heel licht in dezelfde tint, altijd goed leesbaar. Vinyl: de opvallendste andere kleur.
 */
export function kiesKleuren(punten: Uint8ClampedArray): Kleuren {
  const groepen = groepeer(punten)
  const kleurig = groepen.filter((groep) => groep.c >= KLEURLOOS && groep.l > 0.2)

  // Hoeveel van de hoes heeft ongeveer deze tint?
  const tintaandeel = (groep: Groep) =>
    kleurig.filter((ander) => tintverschil(ander, groep) < 0.5).reduce((som, ander) => som + ander.aandeel, 0)
  const kleurigDeel = kleurig.reduce((som, groep) => som + groep.aandeel, 0)
  const score = (groep: Groep) => {
    const aandeel = tintaandeel(groep)
    return groep.c * Math.min(1, aandeel / 0.08) ** 0.7 * (aandeel > kleurigDeel / 2 ? 0.45 : 1)
  }
  const grond = [...kleurig].sort((a, b) => score(b) - score(a))[0]

  if (!grond) {
    const gemiddeld = groepen.reduce((som, groep) => som + groep.l * groep.aandeel, 0)
    // Kleurloze hoes: een lichte hoes op donker en andersom.
    return gemiddeld > 0.6
      ? { veld: '#1c1c1e', inkt: '#f5f3ee', vinyl: '#e9e6df' }
      : { veld: '#edeae3', inkt: '#161617', vinyl: '#161617' }
  }

  const veldkleur = { ...grond, c: Math.min(0.24, Math.max(grond.c * 1.15, 0.09)) }
  const donker = (h: number) => naarHex({ l: 0.22, c: 0.07, h })
  const licht = (h: number) => naarHex({ l: 0.97, c: 0.035, h })
  // Middentonen zijn met geen enkele inkt goed leesbaar: maak ze lichter of donkerder.
  const metDonkereInkt = grond.l >= 0.56
  let veld = naarHex(veldkleur)
  // Staat er al een donkere kleur op de hoes, zoals marineblauw, dan krijgt de tekst die tint.
  const donkerste = groepen
    .filter((groep) => groep.l < 0.42 && groep.c > 0.04 && groep.aandeel >= 0.02)
    .sort((a, b) => b.c * b.aandeel - a.c * a.aandeel)[0]
  const inkt = metDonkereInkt ? donker((donkerste ?? grond).h) : licht(grond.h)
  while (contrast(veld, inkt) < 4.6) {
    veldkleur.l += metDonkereInkt ? 0.01 : -0.01
    veld = naarHex(veldkleur)
  }

  const ander = kleurig
    .filter((groep) => tintverschil(groep, grond) > 0.6)
    .sort((a, b) => b.c * b.aandeel ** 0.5 - a.c * a.aandeel ** 0.5)[0]
  const vinyl = naarHex(
    ander
      ? { ...ander, l: Math.min(0.85, Math.max(0.5, ander.l)), c: Math.max(ander.c, 0.13) }
      : { l: metDonkereInkt ? 0.4 : 0.8, c: 0.14, h: grond.h + 0.5 },
  )
  return { veld, inkt, vinyl }
}

/** Zachtere tekst voor lange stukken op een blad in de inktkleur. */
export function bladtekst({ veld, inkt }: Kleuren): string {
  return `color-mix(in oklab, ${veld} 30%, ${helderheid(inkt) < 0.3 ? 'white' : 'black'})`
}

export async function kleurenVanHoes(hoes: Hoes): Promise<Kleuren> {
  const beeld = await createImageBitmap(new Blob([hoes.gegevens], { type: hoes.type }))
  const doek = document.createElement('canvas')
  doek.width = doek.height = 64
  const pen = doek.getContext('2d', { willReadFrequently: true })!
  pen.drawImage(beeld, 0, 0, 64, 64)
  beeld.close()
  return kiesKleuren(pen.getImageData(0, 0, 64, 64).data)
}

const VASTE_KLEUREN: Kleuren[] = [
  { veld: '#f0812a', inkt: '#3d1409', vinyl: '#ffd34d' },
  { veld: '#ff4f8b', inkt: '#330a30', vinyl: '#ffb04a' },
  { veld: '#e8f25a', inkt: '#241046', vinyl: '#ff5fa8' },
  { veld: '#14623a', inkt: '#ffe95c', vinyl: '#ffd91f' },
  { veld: '#ff5a3c', inkt: '#0a1640', vinyl: '#2a5cf0' },
  { veld: '#f7b5c8', inkt: '#6a1b4d', vinyl: '#e8443c' },
  { veld: '#c5a4ff', inkt: '#3a1a5c', vinyl: '#ff8f7a' },
  { veld: '#9ff0dc', inkt: '#07444d', vinyl: '#2fa9a4' },
]

/** Voor schermen zonder plaat; gelijk aan de beginwaarden in stijl.css. */
export const STANDAARD = VASTE_KLEUREN[4]

/** De kleuren uit de hoes, of een vaste set die bij artiest en titel hoort. */
export function kleurenVoor(plaat: Pick<Plaat, 'artiest' | 'titel' | 'kleuren'>): Kleuren {
  if (plaat.kleuren) return plaat.kleuren
  let som = 0
  for (const teken of plaat.artiest + plaat.titel) som = (som * 31 + teken.codePointAt(0)!) % 65_521
  return VASTE_KLEUREN[som % VASTE_KLEUREN.length]
}
