# Platenkast Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Een webapp op het beginscherm van één iPhone waarmee de gebruiker door de eigen platencollectie bladert en kiest wat er gedraaid wordt.

**Architecture:** Een React-app zonder server. Alle gegevens staan in IndexedDB; `opslag` is het enige onderdeel dat daar bij kan. De rekenregels voor kiezen en de reservekopie zijn losse functies zonder scherm of opslag. Een service worker bewaart de app zelf, zodat hij offline opent. GitHub Pages levert de bestanden.

**Tech Stack:** TypeScript, React 19, Vite 8, vite-plugin-pwa, idb, Vitest, Testing Library, Playwright (Chromium, al aanwezig in de bouwomgeving).

**Ontwerp:** `docs/superpowers/specs/2026-12-23-platenkast-design.md`

> **Bijgewerkt tijdens de bouw.** Taak 1, 2, 3, 5 en 6 zijn volgens dit plan gebouwd. Na het goedkeuren van de nieuwe stijl zijn de schermen uit taak 7 en 8 anders geworden: zie het ontwerpdocument en `ontwerp/index.html`. Daar kwamen `src/kleur.ts`, `Bak`, `Kaart`, `Muur`, `Blad`, `Titel` en `Welkom` bij. Voor de schermen is de code in de repository leidend, niet de code hieronder. De aparte proefpagina uit taak 4 is vervallen: de app zelf dient als proef. Taak 9 staat nog open.

## Global Constraints

- Alle opdrachten draaien vanuit `/home/user/platenkast`, op branch `main`.
- Alle teksten in de app, namen in de code en commitberichten zijn Nederlands.
- Eén gebruiker, één iPhone, minder dan 100 platen. Geen accounts en geen server.
- Bladeren, kiezen en de reservekopie werken zonder internet.
- Maximaal één verzoek per seconde naar MusicBrainz; zoeken pas na een tik op Zoeken.
- Foto's worden hooguit 1000 pixels breed of hoog.
- Hoezen worden als `ArrayBuffer` bewaard, niet als `Blob`.
- Invoervelden houden een letter van minstens 16 pixels, anders zoomt iOS in.
- Installeer Playwright niet: `require('playwright')` werkt al. Voeg het niet toe aan `package.json`.
- Zet geen gegevens van de gebruiker in de repository of in verzoeken aan andere diensten.
- Buiten deze versie: barcodes, verlanglijst, waarde, Discogs, synchronisatie.

## Goed om te weten

- De code hieronder is vooraf in een tijdelijke map uitgeprobeerd: typecontrole, 53 tests en de browserronde slaagden. MusicBrainz en de Cover Art Archive zijn vanuit de bouwomgeving niet bereikbaar en zijn daar nagebootst. Taak 4 controleert de echte diensten.
- `npm audit` meldt 4 matige kwetsbaarheden in `workbox-build`. Dat draait alleen tijdens het bouwen en komt niet in de app. Voer geen `npm audit fix --force` uit: dat zet `vite-plugin-pwa` een hoofdversie terug.
- MusicBrainz geeft hooguit 100 uitgaven per verzoek. Bij albums met meer uitgaven is "de oudste vinyluitgave" de oudste uit die 100. Dat bepaalt alleen de nummerlijst, die de gebruiker kan aanpassen.

## Bestanden

| Bestand | Verantwoordelijkheid |
|---|---|
| `src/types.ts` | gegevenstypen |
| `src/opslag.ts` | lezen en schrijven in IndexedDB |
| `src/muziekdatabase.ts` | zoeken en ophalen bij MusicBrainz en Cover Art Archive |
| `src/kiezen.ts` | filteren, sorteren, willekeurig kiezen, dubbele herkennen |
| `src/datum.ts` | kalenderdag en weergave van datums |
| `src/reservekopie.ts` | kopie maken, controleren en lezen; herinnering bepalen |
| `src/delen.ts` | deelmenu van de iPhone |
| `src/afbeelding.ts` | foto's verkleinen |
| `src/installatie.ts` | herkennen of de app vanaf het beginscherm draait |
| `src/collectie.ts` | collectie in het geheugen, gelijk met de opslag |
| `src/schermen/*.tsx` | schermen en hun onderdelen |
| `src/App.tsx`, `src/main.tsx`, `src/stijl.css` | navigatie, start en vormgeving |
| `tests/*`, `e2e/hoofdroutes.cjs` | tests en browserronde |

---

### Task 1: Lege app die op het beginscherm kan

**Files:**
- Create: `package.json`, `.gitignore`, `tsconfig.json`, `vite.config.ts`, `index.html`, `scripts/maak-iconen.py`, `.github/workflows/pages.yml`
- Create: `src/installatie.ts`, `src/schermen/Installatiehulp.tsx`, `src/stijl.css`, `src/main.tsx`
- Test: `tests/installatie.test.ts`

**Interfaces:**
- Produces: `staatOpBeginscherm(venster: Window): boolean`, component `Installatiehulp`, alle CSS-klassen, en de opdrachten `npm test`, `npm run typecheck`, `npm run build`, `npm run e2e`.

- [ ] **Step 1: Maak de projectbestanden**

`package.json`:

````json
{
  "name": "platenkast",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview --port 4173 --strictPort",
    "e2e": "node e2e/hoofdroutes.cjs"
  },
  "dependencies": {
    "idb": "^8.0.4",
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "^10.4.2",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.15",
    "@types/react": "^19.3.4",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.4.0",
    "fake-indexeddb": "^6.2.9",
    "jsdom": "^31.3.0",
    "typescript": "^7.1.2",
    "vite": "^8.4.5",
    "vite-plugin-pwa": "^2.0.0",
    "vitest": "^5.1.2"
  }
}
````

`.gitignore`:

````
node_modules
dist
e2e/schermen
````

`tsconfig.json`:

````json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests"]
}
````

`vite.config.ts`:

````ts
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relatief, zodat de app onder elk pad op GitHub Pages werkt.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // 'prompt' zonder melding: een nieuwe versie wacht tot de app opnieuw opent.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeAssets: ['icoon-180.png'],
      manifest: {
        name: 'Platenkast',
        short_name: 'Platenkast',
        lang: 'nl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#16211f',
        theme_color: '#16211f',
        icons: [
          { src: 'icoon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icoon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
})
````

`index.html`:

````html
<!doctype html>
<html lang="nl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#16211f" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Platenkast" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <link rel="apple-touch-icon" href="./icoon-180.png" />
    <link rel="icon" href="./icoon-192.png" />
    <title>Platenkast</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
````

`scripts/maak-iconen.py`:

````python
"""Tekent de app-iconen. Eenmalig: python3 scripts/maak-iconen.py"""
from PIL import Image, ImageDraw

GROOT = 1024
beeld = Image.new("RGB", (GROOT, GROOT), "#16211f")
pen = ImageDraw.Draw(beeld)


def cirkel(straal, kleur, lijn=None):
    m = GROOT // 2
    pen.ellipse((m - straal, m - straal, m + straal, m + straal), fill=kleur, outline=lijn, width=6)


cirkel(400, "#0a0f0e")
for straal in (350, 300, 250):
    cirkel(straal, "#0a0f0e", "#2c3d39")
cirkel(170, "#f0a03c")
cirkel(26, "#16211f")

for maat in (180, 192, 512):
    beeld.resize((maat, maat), Image.LANCZOS).save(f"public/icoon-{maat}.png")
````

`.github/workflows/pages.yml`:

````yaml
name: Zet online
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  pages:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.zetten.outputs.page_url }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist
      - id: zetten
        uses: actions/deploy-pages@v5
````

- [ ] **Step 2: Installeer de pakketten en teken de iconen**

Run: `npm install && python3 scripts/maak-iconen.py && ls public`
Expected: `icoon-180.png  icoon-192.png  icoon-512.png`

- [ ] **Step 3: Schrijf de test**

`tests/installatie.test.ts`:

````ts
import { expect, test } from 'vitest'
import { staatOpBeginscherm } from '../src/installatie'

const venster = (standalone: boolean | undefined, matches: boolean) =>
  ({ navigator: { standalone }, matchMedia: () => ({ matches }) }) as unknown as Window

test('herkent de app op het beginscherm', () => {
  expect(staatOpBeginscherm(venster(true, false))).toBe(true)
  expect(staatOpBeginscherm(venster(undefined, true))).toBe(true)
  expect(staatOpBeginscherm(venster(false, false))).toBe(false)
})
````

- [ ] **Step 4: Controleer dat de test faalt**

Run: `npx vitest run tests/installatie.test.ts`
Expected: FAIL, `../src/installatie` bestaat niet.

- [ ] **Step 5: Schrijf de code**

`src/installatie.ts`:

````ts
/** Draait de app vanaf het beginscherm, en dus met zijn eigen opslag? */
export function staatOpBeginscherm(venster: Window): boolean {
  return (
    (venster.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    venster.matchMedia('(display-mode: standalone)').matches
  )
}
````

`src/schermen/Installatiehulp.tsx`:

````tsx
export function Installatiehulp() {
  return (
    <main className="scherm">
      <h1>Zet Platenkast op je beginscherm</h1>
      <ol>
        <li>Tik in Safari op de deelknop. Zie je die niet, tik dan eerst op de drie puntjes.</li>
        <li>Kies ‘Zet op beginscherm’ en tik op ‘Voeg toe’.</li>
        <li>Open Platenkast voortaan met het nieuwe icoon.</li>
      </ol>
      <p className="zacht">
        De app op je beginscherm heeft een eigen opslag. Daarom kun je pas platen toevoegen als je hem daar opent.
      </p>
    </main>
  )
}
````

`src/main.tsx`:

````tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { staatOpBeginscherm } from './installatie'
import { Installatiehulp } from './schermen/Installatiehulp'
import './stijl.css'

const klaar = import.meta.env.DEV || staatOpBeginscherm(window)

createRoot(document.getElementById('root')!).render(
  <StrictMode>{klaar ? <p>Platenkast draait vanaf het beginscherm.</p> : <Installatiehulp />}</StrictMode>,
)
````

`src/stijl.css`:

````css
:root {
  color-scheme: dark;
  --grond: #16211f;
  --vlak: #22312e;
  --rand: #3a4d49;
  --tekst: #f3efe4;
  --zacht: #a9b8b3;
  --accent: #f0a03c;
  --gevaar: #ff9a86;
  --tabhoogte: 3.5rem;
  font: 1rem/1.45 -apple-system, system-ui, sans-serif;
  background: var(--grond);
  color: var(--tekst);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: env(safe-area-inset-top) 0 calc(var(--tabhoogte) + env(safe-area-inset-bottom));
}

h1 {
  font-size: 1.4rem;
  line-height: 1.2;
  margin: 0;
  overflow-wrap: anywhere;
}

h2 {
  font-size: 1rem;
  margin: 0.5rem 0;
}

p {
  margin: 0;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* 16 pixels of groter: anders zoomt iOS in bij het typen. */
input,
select,
button,
.knop {
  font: inherit;
  color: inherit;
  min-height: 2.75rem;
  border: 1px solid var(--rand);
  border-radius: 0.6rem;
  background: var(--vlak);
  padding: 0.5rem 0.9rem;
}

input {
  width: 100%;
  min-width: 0;
}

button,
.knop {
  cursor: pointer;
  touch-action: manipulation;
}

.knop {
  display: block;
  text-align: center;
}

button:disabled {
  opacity: 0.45;
}

:focus-visible,
.knop:focus-within {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.hoofdknop {
  background: var(--accent);
  border-color: var(--accent);
  color: #1d1405;
  font-weight: 600;
}

.hoofdknop[aria-pressed='true'] {
  background: transparent;
  color: var(--accent);
}

.stil {
  background: none;
  border-color: transparent;
  color: var(--zacht);
}

.gevaar {
  border-color: var(--gevaar);
  color: var(--gevaar);
}

.zacht {
  color: var(--zacht);
}

.onzichtbaar {
  position: absolute;
  width: 1px;
  height: 1px;
  min-height: 0;
  padding: 0;
  opacity: 0;
}

.scherm,
.formulier {
  display: grid;
  gap: 1rem;
}

.scherm {
  padding: 1rem;
  max-width: 34rem;
  margin: 0 auto;
}

.scherm > .stil {
  justify-self: start;
  padding-left: 0;
}

.formulier > label:not(.knop) {
  display: grid;
  gap: 0.25rem;
}

fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: grid;
  gap: 0.5rem;
}

.rij {
  display: flex;
  gap: 0.5rem;
}

.rij > button {
  flex: none;
}

.positie {
  flex: none;
  width: 3.75rem;
}

.leeg {
  display: grid;
  gap: 1rem;
  justify-items: center;
  text-align: center;
  padding: 20vh 1.5rem 0;
}

.melding,
.opmerking,
.herinnering {
  border-radius: 0.6rem;
  background: var(--vlak);
  padding: 0.75rem 1rem;
}

.melding {
  border: 1px solid var(--gevaar);
  display: grid;
  gap: 0.75rem;
}

.herinnering {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin: 0.5rem 1rem 0;
}

.herinnering span {
  flex: 1;
}

.hoes {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 0.3rem;
  background: var(--vlak);
}

.hoes-neutraal {
  display: grid;
  align-content: center;
  gap: 0.25rem;
  padding: 1.5rem;
  text-align: center;
  overflow: hidden;
  overflow-wrap: anywhere;
  border: 1px solid var(--rand);
}

.hoes-neutraal strong {
  font-size: 1.4rem;
  line-height: 1.2;
}

.scherm > .hoes,
.formulier > .hoes {
  max-width: 16rem;
  justify-self: center;
}

.labels {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.label {
  border: 1px solid var(--rand);
  border-radius: 99rem;
  background: none;
  padding: 0.3rem 0.9rem;
}

.label[aria-pressed='true'] {
  background: var(--tekst);
  border-color: var(--tekst);
  color: var(--grond);
}

.labels-schuif {
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 0 1rem;
}

.labels-schuif .label {
  flex: none;
}

.bladeren {
  display: grid;
  gap: 0.75rem;
  padding: 0.75rem 0;
}

.balk {
  display: grid;
  gap: 0.5rem;
  min-width: 0;
}

.volgorde {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0 1rem;
  color: var(--zacht);
}

.volgorde select {
  color: var(--tekst);
}

.bak {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}

.bak::-webkit-scrollbar,
.labels-schuif::-webkit-scrollbar {
  display: none;
}

.vak {
  flex: 0 0 100%;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  border: 0;
  border-radius: 0;
  background: none;
  padding: 0 1rem;
}

.vak > .hoes {
  /* Op lage schermen blijven de knoppen zo in beeld. */
  width: min(100%, 48vh);
  margin: 0 auto;
}

.bijschrift {
  padding: 0 1rem;
  text-align: center;
}

.knoppen {
  padding: 0 1rem;
}

.knoppen > button {
  flex: 1;
}

.lijst li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.4rem 0;
  border-bottom: 1px solid var(--rand);
}

.lijst .positie + span {
  flex: 1;
}

.resultaten {
  display: grid;
  gap: 0.5rem;
}

.resultaat {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.5rem;
  text-align: left;
}

.resultaat img {
  flex: none;
  width: 4rem;
  height: 4rem;
  object-fit: cover;
  border-radius: 0.3rem;
}

.resultaat > span {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.tabs {
  position: fixed;
  inset: auto 0 0;
  display: flex;
  background: var(--vlak);
  border-top: 1px solid var(--rand);
  padding-bottom: env(safe-area-inset-bottom);
}

.tabs button {
  flex: 1;
  height: var(--tabhoogte);
  border: 0;
  border-radius: 0;
  background: none;
  color: var(--zacht);
}

.tabs button[aria-current] {
  color: var(--accent);
  font-weight: 600;
}
````

- [ ] **Step 6: Controleer test en build**

Run: `npm test && npm run build && ls dist/sw.js dist/manifest.webmanifest`
Expected: 1 test geslaagd, build zonder fouten, beide bestanden bestaan.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Zet lege app op die op het beginscherm kan

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 2: Opslag

**Files:**
- Create: `src/types.ts`, `src/opslag.ts`
- Test: `tests/hulp.ts`, `tests/opslag.test.ts`

**Interfaces:**
- Produces: de typen `Nummer`, `Hoes`, `Plaat`, `PlaatInvoer`, `Draaibeurt`, `Instellingen`, `Collectie`.
- Produces: `maakOpslag(naam?: string): Opslag` met `alles(): Promise<Collectie>`, `voegToe(plaat)`, `wijzig(plaat)`, `verwijder(plaatId)`, `bewaarDraaibeurt(beurt)`, `verwijderDraaibeurt(id)`, `bewaarInstellingen(instellingen)` en `vervangAlles(collectie)`, elk `Promise<void>`.
- Produces voor tests: `maakPlaat(velden?)`, `beurt(plaatId, datum)`, `hoes(...bytes)`.

- [ ] **Step 1: Schrijf de typen, de testhulp en de tests**

`src/types.ts`:

````ts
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

export interface Plaat {
  id: string
  artiest: string
  titel: string
  jaar?: number
  nummers: Nummer[]
  labels: string[]
  hoes?: Hoes
  musicbrainzId?: string
  /** ISO-tijdstip. */
  toegevoegdOp: string
}

export type PlaatInvoer = Omit<Plaat, 'id' | 'toegevoegdOp'>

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
````

`tests/hulp.ts`:

````ts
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
````

`tests/opslag.test.ts`:

````ts
import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { maakOpslag, type Opslag } from '../src/opslag'
import { beurt, hoes, maakPlaat } from './hulp'

let opslag: Opslag
let teller = 0

beforeEach(() => {
  opslag = maakOpslag(`test-${++teller}`)
})

test('begint leeg', async () => {
  expect(await opslag.alles()).toEqual({ platen: [], draaibeurten: [], instellingen: { toegevoegdSindsKopie: 0 } })
})

test('bewaart een plaat met hoes en telt hem voor de herinnering', async () => {
  const plaat = maakPlaat({ hoes: hoes(1, 2, 255) })
  await opslag.voegToe(plaat)
  const { platen, instellingen } = await opslag.alles()
  expect(platen).toEqual([plaat])
  expect([...new Uint8Array(platen[0].hoes!.gegevens)]).toEqual([1, 2, 255])
  expect(instellingen.toegevoegdSindsKopie).toBe(1)
})

test('een plaat wijzigen telt niet als toevoegen', async () => {
  const plaat = maakPlaat()
  await opslag.voegToe(plaat)
  await opslag.wijzig({ ...plaat, titel: 'Nieuw' })
  const { platen, instellingen } = await opslag.alles()
  expect(platen.map((p) => p.titel)).toEqual(['Nieuw'])
  expect(instellingen.toegevoegdSindsKopie).toBe(1)
})

test('twee keer draaien op één dag telt één keer', async () => {
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  expect((await opslag.alles()).draaibeurten).toHaveLength(1)
})

test('een plaat verwijderen haalt ook zijn draaibeurten weg, en alleen die', async () => {
  await opslag.voegToe(maakPlaat({ id: 'a' }))
  await opslag.voegToe(maakPlaat({ id: 'b' }))
  await opslag.bewaarDraaibeurt(beurt('a', '2026-05-01'))
  await opslag.bewaarDraaibeurt(beurt('b', '2026-05-01'))
  await opslag.verwijder('a')
  const { platen, draaibeurten } = await opslag.alles()
  expect(platen.map((p) => p.id)).toEqual(['b'])
  expect(draaibeurten).toEqual([beurt('b', '2026-05-01')])
})

test('vervangAlles vervangt platen, draaibeurten en instellingen', async () => {
  await opslag.voegToe(maakPlaat({ id: 'oud' }))
  const nieuw = {
    platen: [maakPlaat({ id: 'nieuw' })],
    draaibeurten: [beurt('nieuw', '2026-05-01')],
    instellingen: { toegevoegdSindsKopie: 0, laatsteKopie: '2026-05-02T00:00:00.000Z' },
  }
  await opslag.vervangAlles(nieuw)
  expect(await opslag.alles()).toEqual(nieuw)
})

test('mislukt vervangen halverwege, dan blijft de oude collectie staan', async () => {
  const oud = maakPlaat({ id: 'oud' })
  await opslag.voegToe(oud)
  const onbewaarbaar = { ...maakPlaat({ id: 'stuk' }), titel: (() => {}) as unknown as string }
  await expect(
    opslag.vervangAlles({
      platen: [maakPlaat({ id: 'nieuw' }), onbewaarbaar],
      draaibeurten: [],
      instellingen: { toegevoegdSindsKopie: 0 },
    }),
  ).rejects.toThrow()
  expect((await opslag.alles()).platen).toEqual([oud])
})
````

- [ ] **Step 2: Controleer dat de tests falen**

Run: `npx vitest run tests/opslag.test.ts`
Expected: FAIL, `../src/opslag` bestaat niet.

- [ ] **Step 3: Schrijf de code**

`src/opslag.ts`:

````ts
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
      await Promise.all([
        tx.objectStore('platen').delete(plaatId),
        ...ids.map((id) => beurten.delete(id)),
        tx.done,
      ])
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
````

- [ ] **Step 4: Controleer dat de tests slagen**

Run: `npx vitest run tests/opslag.test.ts && npm run typecheck`
Expected: 7 tests geslaagd, geen typefouten.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Bewaar platen en draaibeurten op de telefoon

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 3: Muziekdatabase

**Files:**
- Create: `src/muziekdatabase.ts`
- Test: `tests/muziekdatabase.test.ts`

**Interfaces:**
- Consumes: `Hoes`, `Nummer` uit `src/types.ts`.
- Produces: `maakMuziekdatabase(haal?: typeof fetch, tussenpoos?: number): Muziekdatabase` met `zoek(tekst): Promise<Zoekresultaat[]>`, `haalNummers(id): Promise<Nummer[]>`, `haalGenre(id): Promise<string | undefined>` en `haalHoes(id): Promise<Hoes | undefined>`. Bij een storing gooien ze een fout.
- Produces: `voorbeeldhoes(id): string` en `Zoekresultaat { musicbrainzId, artiest, titel, jaar?, soort? }`.

- [ ] **Step 1: Schrijf de tests**

`tests/muziekdatabase.test.ts`:

````ts
import { afterEach, expect, test, vi } from 'vitest'
import { kiesUitgave, maakMuziekdatabase, maakZoekvraag } from '../src/muziekdatabase'

afterEach(() => vi.useRealTimers())

/** Beantwoordt verzoeken op basis van een stuk van het adres. */
function nepInternet(antwoorden: Record<string, () => Response>) {
  const adressen: string[] = []
  const haal = (async (adres: string) => {
    adressen.push(adres)
    const sleutel = Object.keys(antwoorden).find((deel) => adres.includes(deel))
    if (!sleutel) throw new Error(`Onverwacht verzoek: ${adres}`)
    return antwoorden[sleutel]()
  }) as unknown as typeof fetch
  return { haal, adressen }
}

test('elk woord wordt in titel of artiest gezocht', () => {
  expect(maakZoekvraag('Miles Blue')).toBe(
    '(releasegroup:miles OR artist:miles) AND (releasegroup:blue OR artist:blue) AND primarytype:(album OR ep OR single)',
  )
})

test('losse leestekens vallen weg en bijzondere tekens worden onschadelijk gemaakt', () => {
  expect(maakZoekvraag('AC/DC & help!')).toBe(
    '(releasegroup:ac\\/dc OR artist:ac\\/dc) AND (releasegroup:help\\! OR artist:help\\!) AND primarytype:(album OR ep OR single)',
  )
  expect(maakZoekvraag(' & ')).toBe('')
})

test('zoek zet albums om, ook met meerdere artiesten of zonder jaar', async () => {
  const { haal } = nepInternet({
    'release-group?': () =>
      Response.json({
        'release-groups': [
          {
            id: 'rg1',
            title: 'Ella and Louis',
            'first-release-date': '1956-11',
            'primary-type': 'Album',
            'artist-credit': [{ name: 'Ella Fitzgerald', joinphrase: ' & ' }, { name: 'Louis Armstrong' }],
          },
          { id: 'rg2', title: 'Onbekend', 'first-release-date': '', 'artist-credit': [{ name: 'X' }] },
        ],
      }),
  })
  expect(await maakMuziekdatabase(haal, 0).zoek('ella louis')).toEqual([
    { musicbrainzId: 'rg1', artiest: 'Ella Fitzgerald & Louis Armstrong', titel: 'Ella and Louis', jaar: 1956, soort: 'Album' },
    { musicbrainzId: 'rg2', artiest: 'X', titel: 'Onbekend', jaar: undefined, soort: undefined },
  ])
})

test('zoeken zonder letters vraagt niets op', async () => {
  const { haal, adressen } = nepInternet({})
  expect(await maakMuziekdatabase(haal, 0).zoek('  ')).toEqual([])
  expect(adressen).toEqual([])
})

test('zoeken faalt als MusicBrainz een fout geeft', async () => {
  const { haal } = nepInternet({ 'release-group?': () => new Response('', { status: 503 }) })
  await expect(maakMuziekdatabase(haal, 0).zoek('x')).rejects.toThrow('503')
})

test('kiesUitgave neemt de oudste vinyluitgave', () => {
  const uitgaven = [
    { id: 'cd', date: '1950', media: [{ format: 'CD' }] },
    { id: 'zonder datum', media: [{ format: 'Vinyl' }] },
    { id: 'later', date: '1997', media: [{ format: '12" Vinyl' }] },
    { id: 'eerst', date: '1959-08-17', media: [{ format: '12" Vinyl' }] },
  ]
  expect(kiesUitgave(uitgaven)?.id).toBe('eerst')
  expect(kiesUitgave([uitgaven[0]])?.id).toBe('cd')
  expect(kiesUitgave([])).toBeUndefined()
})

test('haalNummers leest alle platen van de gekozen uitgave', async () => {
  const { haal } = nepInternet({
    'release?': () => Response.json({ releases: [{ id: 'r1', date: '1970', media: [{ format: '12" Vinyl' }] }] }),
    'release/r1?': () =>
      Response.json({
        id: 'r1',
        media: [{ tracks: [{ number: 'A1', title: 'Een' }] }, { tracks: [{ number: 'C1', title: 'Twee' }] }],
      }),
  })
  expect(await maakMuziekdatabase(haal, 0).haalNummers('rg1')).toEqual([
    { positie: 'A1', titel: 'Een' },
    { positie: 'C1', titel: 'Twee' },
  ])
})

test('haalGenre geeft het meest gekozen genre', async () => {
  const { haal } = nepInternet({
    'release-group/rg1?': () => Response.json({ genres: [{ name: 'bop', count: 2 }, { name: 'modal jazz', count: 9 }] }),
    'release-group/rg2?': () => Response.json({ genres: [] }),
  })
  const database = maakMuziekdatabase(haal, 0)
  expect(await database.haalGenre('rg1')).toBe('modal jazz')
  expect(await database.haalGenre('rg2')).toBeUndefined()
})

test('haalHoes geeft bytes, niets bij 404 en een fout bij storing', async () => {
  const { haal } = nepInternet({
    '/wel/': () => new Response(new Uint8Array([7, 8]), { headers: { 'content-type': 'image/png' } }),
    '/geen/': () => new Response('', { status: 404 }),
    '/storing/': () => new Response('', { status: 500 }),
  })
  const database = maakMuziekdatabase(haal, 0)
  const hoes = await database.haalHoes('wel')
  expect(hoes?.type).toBe('image/png')
  expect([...new Uint8Array(hoes!.gegevens)]).toEqual([7, 8])
  expect(await database.haalHoes('geen')).toBeUndefined()
  await expect(database.haalHoes('storing')).rejects.toThrow('500')
})

test('verzoeken aan MusicBrainz gaan met een tussenpoos de deur uit', async () => {
  vi.useFakeTimers()
  const { haal, adressen } = nepInternet({ 'release-group/': () => Response.json({}) })
  const database = maakMuziekdatabase(haal, 1100)
  const klaar = Promise.all([database.haalGenre('a'), database.haalGenre('b'), database.haalGenre('c')])
  await vi.advanceTimersByTimeAsync(0)
  expect(adressen).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(1100)
  expect(adressen).toHaveLength(2)
  await vi.advanceTimersByTimeAsync(1100)
  expect(adressen).toHaveLength(3)
  await klaar
})
````

- [ ] **Step 2: Controleer dat de tests falen**

Run: `npx vitest run tests/muziekdatabase.test.ts`
Expected: FAIL, `../src/muziekdatabase` bestaat niet.

- [ ] **Step 3: Schrijf de code**

`src/muziekdatabase.ts`:

````ts
import type { Hoes, Nummer } from './types'

const MUSICBRAINZ = 'https://musicbrainz.org/ws/2'
const HOEZEN = 'https://coverartarchive.org/release-group'

export interface Zoekresultaat {
  musicbrainzId: string
  artiest: string
  titel: string
  jaar?: number
  /** Bijvoorbeeld "Album" of "EP". */
  soort?: string
}

export interface Muziekdatabase {
  zoek(tekst: string): Promise<Zoekresultaat[]>
  haalNummers(musicbrainzId: string): Promise<Nummer[]>
  haalGenre(musicbrainzId: string): Promise<string | undefined>
  /** Undefined als het archief geen hoes heeft. */
  haalHoes(musicbrainzId: string): Promise<Hoes | undefined>
}

interface Album {
  id: string
  title: string
  'first-release-date'?: string
  'primary-type'?: string
  'artist-credit'?: { name: string; joinphrase?: string }[]
}

interface Uitgave {
  id: string
  date?: string
  media?: { format?: string | null; tracks?: { number: string; title: string }[] }[]
}

export function voorbeeldhoes(musicbrainzId: string): string {
  return `${HOEZEN}/${musicbrainzId}/front-250`
}

/** Elk woord moet in de titel of in de artiest voorkomen. */
export function maakZoekvraag(tekst: string): string {
  const woorden = tekst
    .toLowerCase()
    .split(/\s+/)
    .filter((woord) => /[\p{L}\p{N}]/u.test(woord))
    .map((woord) => woord.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&'))
  if (!woorden.length) return ''
  const delen = woorden.map((woord) => `(releasegroup:${woord} OR artist:${woord})`)
  return `${delen.join(' AND ')} AND primarytype:(album OR ep OR single)`
}

/** Eerst vinyl, daarbinnen de oudste. Uitgaven zonder datum komen achteraan. */
export function kiesUitgave(uitgaven: Uitgave[]): Uitgave | undefined {
  const opVinyl = (uitgave: Uitgave) => uitgave.media?.some((deel) => /vinyl/i.test(deel.format ?? '')) ?? false
  return [...uitgaven].sort((a, b) => {
    if (opVinyl(a) !== opVinyl(b)) return opVinyl(a) ? -1 : 1
    return (a.date || '9999').localeCompare(b.date || '9999')
  })[0]
}

export function maakMuziekdatabase(
  haal: typeof fetch = (...invoer) => fetch(...invoer),
  tussenpoos = 1100,
): Muziekdatabase {
  let volgendeBeurt = 0

  /** MusicBrainz staat één verzoek per seconde toe. */
  async function vraag<T>(pad: string, velden: Record<string, string>): Promise<T> {
    const nu = Date.now()
    const start = Math.max(nu, volgendeBeurt)
    volgendeBeurt = start + tussenpoos
    if (start > nu) await new Promise((klaar) => setTimeout(klaar, start - nu))
    const antwoord = await haal(`${MUSICBRAINZ}/${pad}?${new URLSearchParams({ ...velden, fmt: 'json' })}`, {
      signal: AbortSignal.timeout(15_000),
    })
    if (!antwoord.ok) throw new Error(`MusicBrainz antwoordde met ${antwoord.status}`)
    return antwoord.json()
  }

  return {
    async zoek(tekst) {
      const query = maakZoekvraag(tekst)
      if (!query) return []
      const antwoord = await vraag<{ 'release-groups': Album[] }>('release-group', { query, limit: '25' })
      return antwoord['release-groups'].map((album) => ({
        musicbrainzId: album.id,
        artiest: (album['artist-credit'] ?? []).map((deel) => deel.name + (deel.joinphrase ?? '')).join(''),
        titel: album.title,
        jaar: Number(album['first-release-date']?.slice(0, 4)) || undefined,
        soort: album['primary-type'],
      }))
    },

    async haalNummers(musicbrainzId) {
      const lijst = await vraag<{ releases: Uitgave[] }>('release', {
        'release-group': musicbrainzId,
        inc: 'media',
        limit: '100',
      })
      const gekozen = kiesUitgave(lijst.releases)
      if (!gekozen) return []
      const uitgave = await vraag<Uitgave>(`release/${gekozen.id}`, { inc: 'recordings' })
      return (uitgave.media ?? []).flatMap((deel) =>
        (deel.tracks ?? []).map((nummer) => ({ positie: nummer.number, titel: nummer.title })),
      )
    },

    async haalGenre(musicbrainzId) {
      const album = await vraag<{ genres?: { name: string; count: number }[] }>(`release-group/${musicbrainzId}`, {
        inc: 'genres',
      })
      return [...(album.genres ?? [])].sort((a, b) => b.count - a.count)[0]?.name
    },

    async haalHoes(musicbrainzId) {
      const antwoord = await haal(`${HOEZEN}/${musicbrainzId}/front-500`, { signal: AbortSignal.timeout(30_000) })
      if (antwoord.status === 404) return undefined
      if (!antwoord.ok) throw new Error(`Cover Art Archive antwoordde met ${antwoord.status}`)
      return {
        type: antwoord.headers.get('content-type') ?? 'image/jpeg',
        gegevens: await antwoord.arrayBuffer(),
      }
    },
  }
}
````

- [ ] **Step 4: Controleer dat de tests slagen**

Run: `npx vitest run tests/muziekdatabase.test.ts && npm run typecheck`
Expected: 10 tests geslaagd, geen typefouten.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Zoek albums en haal nummers en hoezen op

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 4: Proef op de iPhone

De tijdelijke proefpagina controleert de belangrijkste aanname uit het ontwerp: mag Safari de hoezen van de Cover Art Archive bewaren? Taak 5 en 6 hangen hier niet van af en mogen doorgaan terwijl de gebruiker test. **Begin niet aan taak 7 voordat de uitkomst bekend is.**

**Files:**
- Create: `src/schermen/Hoesbeeld.tsx`, `src/Proef.tsx` (tijdelijk, verdwijnt in taak 8)
- Modify: `src/main.tsx` (volledig vervangen)

**Interfaces:**
- Consumes: `maakOpslag`, `maakMuziekdatabase`, `staatOpBeginscherm`.
- Produces: component `Hoesbeeld` met props `{ hoes?: Hoes; artiest: string; titel: string }`.

- [ ] **Step 1: Schrijf de proefpagina**

`src/schermen/Hoesbeeld.tsx`:

````tsx
import { useEffect, useState } from 'react'
import type { Hoes } from '../types'

interface Props {
  hoes?: Hoes
  artiest: string
  titel: string
}

export function Hoesbeeld({ hoes, artiest, titel }: Props) {
  const [adres, setAdres] = useState<string>()

  useEffect(() => {
    if (!hoes) return
    const nieuw = URL.createObjectURL(new Blob([hoes.gegevens], { type: hoes.type }))
    setAdres(nieuw)
    return () => {
      URL.revokeObjectURL(nieuw)
      setAdres(undefined)
    }
  }, [hoes])

  if (!hoes) {
    return (
      <div className="hoes hoes-neutraal">
        <span>{artiest}</span>
        <strong>{titel}</strong>
      </div>
    )
  }
  return adres ? <img className="hoes" src={adres} alt={`Hoes van ${titel} van ${artiest}`} /> : <div className="hoes" />
}
````

`src/Proef.tsx`:

````tsx
import { type FormEvent, useEffect, useState } from 'react'
import type { Muziekdatabase, Zoekresultaat } from './muziekdatabase'
import type { Opslag } from './opslag'
import type { Plaat } from './types'
import { Hoesbeeld } from './schermen/Hoesbeeld'

/** Tijdelijk: controleert op de iPhone of zoeken en hoezen bewaren echt werken. */
export function Proef({ opslag, database }: { opslag: Opslag; database: Muziekdatabase }) {
  const [tekst, setTekst] = useState('')
  const [resultaten, setResultaten] = useState<Zoekresultaat[]>([])
  const [platen, setPlaten] = useState<Plaat[]>([])
  const [melding, setMelding] = useState('')

  useEffect(() => {
    opslag.alles().then((collectie) => setPlaten(collectie.platen))
  }, [opslag])

  async function stap(naam: string, actie: () => Promise<void>) {
    setMelding(`${naam}…`)
    try {
      await actie()
      setMelding(`${naam}: gelukt`)
    } catch (fout) {
      setMelding(`${naam}: MISLUKT (${fout})`)
    }
  }

  function zoek(e: FormEvent) {
    e.preventDefault()
    stap('Zoeken', async () => setResultaten(await database.zoek(tekst)))
  }

  function bewaar({ musicbrainzId, artiest, titel }: Zoekresultaat) {
    stap('Hoes en nummers bewaren', async () => {
      const hoes = await database.haalHoes(musicbrainzId)
      const nummers = await database.haalNummers(musicbrainzId)
      await opslag.voegToe({
        id: crypto.randomUUID(),
        artiest,
        titel,
        nummers,
        labels: [],
        hoes,
        toegevoegdOp: new Date().toISOString(),
      })
      setPlaten((await opslag.alles()).platen)
    })
  }

  return (
    <main>
      <h1>Proef</h1>
      <form onSubmit={zoek}>
        <input aria-label="Zoek" value={tekst} onChange={(e) => setTekst(e.target.value)} />
        <button type="submit">Zoeken</button>
      </form>
      <p role="status">{melding}</p>
      <h2>Bewaard op deze telefoon</h2>
      {platen.map((plaat) => (
        <div key={plaat.id} style={{ width: 200 }}>
          <Hoesbeeld {...plaat} />
          <p>
            {plaat.titel}: {plaat.nummers.length} nummers
          </p>
        </div>
      ))}
      <h2>Resultaten</h2>
      {resultaten.map((album) => (
        <p key={album.musicbrainzId}>
          <button type="button" onClick={() => bewaar(album)}>
            {album.artiest}: {album.titel} ({album.jaar})
          </button>
        </p>
      ))}
    </main>
  )
}
````

`src/main.tsx`:

````tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Proef } from './Proef'
import { staatOpBeginscherm } from './installatie'
import { maakMuziekdatabase } from './muziekdatabase'
import { maakOpslag } from './opslag'
import { Installatiehulp } from './schermen/Installatiehulp'
import './stijl.css'

const wortel = createRoot(document.getElementById('root')!)

if (import.meta.env.DEV || staatOpBeginscherm(window)) {
  // Verkleint de kans dat iOS de collectie opruimt.
  navigator.storage?.persist?.().catch(() => {})
  wortel.render(
    <StrictMode>
      <Proef opslag={maakOpslag()} database={maakMuziekdatabase()} />
    </StrictMode>,
  )
} else {
  wortel.render(<Installatiehulp />)
}
````

- [ ] **Step 2: Controleer de build**

Run: `npm test && npm run build`
Expected: alles geslaagd.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Voeg tijdelijke proefpagina voor de iPhone toe

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

- [ ] **Step 4: Zet de proef online**

Vraag de gebruiker om een lege, openbare GitHub-repository en om daar bij Settings, Pages, Source "GitHub Actions" te kiezen. Geef deze sessie schrijftoegang met `add_repo` (`access: "push"`), volg wat dat antwoordt voor het adres van de remote, en push:

Run: `git push -u origin main`
Expected: de workflow "Zet online" slaagt en toont het webadres.

- [ ] **Step 5: Laat de gebruiker de proef doen (wacht op de uitkomst)**

1. Open het webadres in Safari. Verwacht: alleen uitleg over het beginscherm.
2. Zet de app op het beginscherm en open hem daar.
3. Zoek een plaat en tik op een resultaat. Verwacht: "Hoes en nummers bewaren: gelukt", met een hoes en een aantal nummers.
4. Sluit de app helemaal, zet de vliegtuigmodus aan en open de app opnieuw. Verwacht: de hoes staat er nog.

Meldt stap 3 een fout bij het bewaren van de hoes, stop dan en leg de gebruiker de keuze uit het ontwerp voor: eigen foto's, of een andere bron voor hoezen.

---

### Task 5: Kiezen

**Files:**
- Create: `src/datum.ts`, `src/kiezen.ts`
- Test: `tests/datum.test.ts`, `tests/kiezen.test.ts`

**Interfaces:**
- Consumes: `Plaat`, `Draaibeurt`.
- Produces: `kalenderdag(moment?: Date): string` en `toonDatum(datum: string): string`.
- Produces: `Volgorde = 'artiest' | 'langNietGedraaid'`, `laatstGedraaid(draaibeurten): Map<string, string>`, `normaliseerLabels(labels): string[]`, `alleLabels(platen): string[]`, `filterOpLabels(platen, gekozen): Plaat[]`, `sorteer(platen, volgorde, laatst): Plaat[]`, `kiesWillekeurig(ids, huidigeId, toeval?): string | undefined`, `isDubbel(platen, artiest, titel): boolean`.

- [ ] **Step 1: Schrijf de tests**

`tests/datum.test.ts`:

````ts
import { expect, test } from 'vitest'
import { kalenderdag, toonDatum } from '../src/datum'

test('kalenderdag gebruikt de lokale dag, ook vlak voor middernacht', () => {
  expect(kalenderdag(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
})

test('toonDatum schrijft de datum voluit', () => {
  expect(toonDatum('2026-12-23')).toBe('23 december 2026')
})
````

`tests/kiezen.test.ts`:

````ts
import { expect, test } from 'vitest'
import {
  alleLabels,
  filterOpLabels,
  isDubbel,
  kiesWillekeurig,
  laatstGedraaid,
  normaliseerLabels,
  sorteer,
} from '../src/kiezen'
import { beurt, maakPlaat } from './hulp'

const titels = (platen: { titel: string }[]) => platen.map((plaat) => plaat.titel)

test('laatstGedraaid geeft per plaat de nieuwste datum', () => {
  const laatst = laatstGedraaid([beurt('a', '2026-03-01'), beurt('a', '2026-05-01'), beurt('a', '2026-04-01')])
  expect(laatst.get('a')).toBe('2026-05-01')
  expect(laatst.has('b')).toBe(false)
})

test('normaliseerLabels maakt klein, knipt spaties weg en verwijdert dubbele en lege', () => {
  expect(normaliseerLabels([' Jazz', 'jazz', '', 'Zondagochtend '])).toEqual(['jazz', 'zondagochtend'])
})

test('alleLabels geeft elk label één keer, op alfabet', () => {
  expect(alleLabels([maakPlaat({ labels: ['soul', 'jazz'] }), maakPlaat({ labels: ['jazz'] })])).toEqual(['jazz', 'soul'])
})

test('filterOpLabels houdt alleen platen over die alle labels hebben', () => {
  const beide = maakPlaat({ labels: ['jazz', 'rustig'] })
  const een = maakPlaat({ labels: ['jazz'] })
  expect(filterOpLabels([beide, een], ['jazz', 'rustig'])).toEqual([beide])
  expect(filterOpLabels([beide, een], [])).toEqual([beide, een])
})

test('sorteren op artiest negeert lidwoorden en zet dezelfde artiest op jaar', () => {
  const platen = [
    maakPlaat({ artiest: 'The Beatles', titel: 'Help!', jaar: 1965 }),
    maakPlaat({ artiest: 'De Dijk', titel: 'Nooit genoeg', jaar: 1991 }),
    maakPlaat({ artiest: 'The Beatles', titel: 'Zonder jaar' }),
    maakPlaat({ artiest: 'the beatles', titel: 'Please Please Me', jaar: 1963 }),
    maakPlaat({ artiest: 'ABBA', titel: 'Arrival', jaar: 1976 }),
  ]
  expect(titels(sorteer(platen, 'artiest', new Map()))).toEqual([
    'Arrival',
    'Please Please Me',
    'Help!',
    'Zonder jaar',
    'Nooit genoeg',
  ])
})

test('lang niet gedraaid: eerst nooit gedraaid op toevoegen, dan oudste draaidatum', () => {
  const platen = [
    maakPlaat({ id: 'recent', titel: 'recent' }),
    maakPlaat({ id: 'oud', titel: 'oud' }),
    maakPlaat({ titel: 'nooit, later toegevoegd', toegevoegdOp: '2026-02-01T00:00:00.000Z' }),
    maakPlaat({ titel: 'nooit, eerst toegevoegd', toegevoegdOp: '2026-01-01T00:00:00.000Z' }),
  ]
  const laatst = new Map([['recent', '2026-06-01'], ['oud', '2026-03-01']])
  expect(titels(sorteer(platen, 'langNietGedraaid', laatst))).toEqual([
    'nooit, eerst toegevoegd',
    'nooit, later toegevoegd',
    'oud',
    'recent',
  ])
})

test('kiesWillekeurig kiest nooit de huidige plaat', () => {
  expect(kiesWillekeurig(['a', 'b', 'c'], 'a', () => 0)).toBe('b')
  expect(kiesWillekeurig(['a', 'b', 'c'], 'a', () => 0.999)).toBe('c')
  expect(kiesWillekeurig(['a'], 'a')).toBeUndefined()
})

test('isDubbel kijkt niet naar hoofdletters of spaties', () => {
  const platen = [maakPlaat({ artiest: 'Nina Simone', titel: 'Pastel Blues' })]
  expect(isDubbel(platen, ' nina simone ', 'PASTEL BLUES')).toBe(true)
  expect(isDubbel(platen, 'Nina Simone', 'Wild Is the Wind')).toBe(false)
})
````

- [ ] **Step 2: Controleer dat de tests falen**

Run: `npx vitest run tests/datum.test.ts tests/kiezen.test.ts`
Expected: FAIL, de modules bestaan niet.

- [ ] **Step 3: Schrijf de code**

`src/datum.ts`:

````ts
/** De lokale kalenderdag als JJJJ-MM-DD. */
export function kalenderdag(moment: Date = new Date()): string {
  const maand = String(moment.getMonth() + 1).padStart(2, '0')
  const dag = String(moment.getDate()).padStart(2, '0')
  return `${moment.getFullYear()}-${maand}-${dag}`
}

/** "2026-12-23" wordt "23 december 2026". */
export function toonDatum(datum: string): string {
  const [jaar, maand, dag] = datum.split('-').map(Number)
  return new Intl.DateTimeFormat('nl-NL', { dateStyle: 'long' }).format(new Date(jaar, maand - 1, dag))
}
````

`src/kiezen.ts`:

````ts
import type { Draaibeurt, Plaat } from './types'

export type Volgorde = 'artiest' | 'langNietGedraaid'

/** Per plaat-id de laatste draaidatum. Nooit gedraaide platen ontbreken. */
export function laatstGedraaid(draaibeurten: Draaibeurt[]): Map<string, string> {
  const laatst = new Map<string, string>()
  for (const { plaatId, datum } of draaibeurten) {
    const bekend = laatst.get(plaatId)
    if (!bekend || datum > bekend) laatst.set(plaatId, datum)
  }
  return laatst
}

export function normaliseerLabels(labels: string[]): string[] {
  return [...new Set(labels.map((label) => label.trim().toLowerCase()).filter(Boolean))]
}

export function alleLabels(platen: Plaat[]): string[] {
  return [...new Set(platen.flatMap((plaat) => plaat.labels))].sort((a, b) => a.localeCompare(b, 'nl'))
}

/** Alleen platen die álle gekozen labels hebben. */
export function filterOpLabels(platen: Plaat[], gekozen: string[]): Plaat[] {
  return platen.filter((plaat) => gekozen.every((label) => plaat.labels.includes(label)))
}

function sorteernaam(artiest: string): string {
  return artiest.trim().replace(/^(the|de|het)\s+/i, '')
}

function opArtiest(a: Plaat, b: Plaat): number {
  return (
    sorteernaam(a.artiest).localeCompare(sorteernaam(b.artiest), 'nl', { sensitivity: 'base' }) ||
    (a.jaar ?? 9999) - (b.jaar ?? 9999) ||
    a.titel.localeCompare(b.titel, 'nl')
  )
}

export function sorteer(platen: Plaat[], volgorde: Volgorde, laatst: Map<string, string>): Plaat[] {
  if (volgorde === 'artiest') return [...platen].sort(opArtiest)
  return [...platen].sort((a, b) => {
    // Nooit gedraaid is een lege tekst en komt dus vóór elke datum.
    const datumA = laatst.get(a.id) ?? ''
    const datumB = laatst.get(b.id) ?? ''
    if (datumA !== datumB) return datumA < datumB ? -1 : 1
    return a.toegevoegdOp < b.toegevoegdOp ? -1 : a.toegevoegdOp > b.toegevoegdOp ? 1 : 0
  })
}

/** Een willekeurige id, nooit de huidige. Undefined als er niets anders is. */
export function kiesWillekeurig(
  ids: string[],
  huidigeId: string | undefined,
  toeval: () => number = Math.random,
): string | undefined {
  const kandidaten = ids.filter((id) => id !== huidigeId)
  return kandidaten[Math.floor(toeval() * kandidaten.length)]
}

export function isDubbel(platen: Plaat[], artiest: string, titel: string): boolean {
  const sleutel = (a: string, t: string) => `${a.trim()}\n${t.trim()}`.toLowerCase()
  return platen.some((plaat) => sleutel(plaat.artiest, plaat.titel) === sleutel(artiest, titel))
}
````

- [ ] **Step 4: Controleer dat de tests slagen**

Run: `npx vitest run tests/datum.test.ts tests/kiezen.test.ts && npm run typecheck`
Expected: 10 tests geslaagd, geen typefouten.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Filter, sorteer en kies platen

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 6: Reservekopie

**Files:**
- Create: `src/reservekopie.ts`, `src/delen.ts`
- Test: `tests/reservekopie.test.ts`, `tests/delen.test.ts`

**Interfaces:**
- Consumes: de typen uit `src/types.ts`.
- Produces: `Kopie { gemaaktOp, platen, draaibeurten }`, `KopieFout` (de melding is voor de gebruiker), `maakKopie(platen, draaibeurten, nu: Date): string`, `leesKopie(tekst): Kopie`, `herinneringNodig(instellingen, platen, nu: Date): boolean`.
- Produces: `deelBestand(bestand: File): Promise<boolean>`; `false` betekent geannuleerd.

- [ ] **Step 1: Schrijf de tests**

`tests/reservekopie.test.ts`:

````ts
import { expect, test } from 'vitest'
import { herinneringNodig, KopieFout, leesKopie, maakKopie } from '../src/reservekopie'
import { beurt, hoes, maakPlaat } from './hulp'

const NU = new Date('2026-06-30T12:00:00.000Z')
const dagenTerug = (dagen: number) => new Date(NU.getTime() - dagen * 86_400_000).toISOString()

test('een kopie maken en teruglezen verliest niets', () => {
  const grote = new Uint8Array(100_000).map((_, i) => i % 256)
  const platen = [
    maakPlaat({
      jaar: 1959,
      nummers: [{ positie: 'A1', titel: 'So What' }],
      labels: ['jazz', 'één'],
      musicbrainzId: 'rg1',
      hoes: { type: 'image/png', gegevens: grote.buffer },
    }),
    maakPlaat({ hoes: hoes(0, 255) }),
    maakPlaat(),
  ]
  const beurten = [beurt('p1', '2026-05-01')]
  const terug = leesKopie(maakKopie(platen, beurten, NU))
  expect(terug).toEqual({ gemaaktOp: NU.toISOString(), platen, draaibeurten: beurten })
  expect(new Uint8Array(terug.platen[0].hoes!.gegevens)).toEqual(grote)
})

const geldig = () => JSON.parse(maakKopie([maakPlaat({ hoes: hoes(1) })], [beurt('p', '2026-05-01')], NU))

test.each([
  ['geen JSON', 'hallo'],
  ['een andere app', JSON.stringify({ ...geldig(), app: 'iets' })],
  ['geen platen', JSON.stringify({ ...geldig(), platen: undefined })],
  ['een plaat zonder titel', JSON.stringify({ ...geldig(), platen: [{ ...geldig().platen[0], titel: undefined }] })],
  ['een kapotte hoes', JSON.stringify({ ...geldig(), platen: [{ ...geldig().platen[0], hoes: { type: 'x', base64: '%' } }] })],
  ['een kapotte datum', JSON.stringify({ ...geldig(), draaibeurten: [{ id: 'x', plaatId: 'p', datum: 'gisteren' }] })],
  ['null', 'null'],
])('weigert een bestand met %s', (_naam, tekst) => {
  expect(() => leesKopie(tekst)).toThrow(KopieFout)
})

test('weigert een nieuwere versie met een eigen melding', () => {
  expect(() => leesKopie(JSON.stringify({ ...geldig(), versie: 2 }))).toThrow('nieuwere versie')
})

test('herinnert niet zonder platen', () => {
  expect(herinneringNodig({ toegevoegdSindsKopie: 10 }, [], NU)).toBe(false)
})

test('herinnert vanaf 10 toegevoegde platen', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(1) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 9 }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 10 }, platen, NU)).toBe(true)
})

test('herinnert 30 dagen na de laatste kopie, of na de eerste plaat als er geen kopie is', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(2) }), maakPlaat({ toegevoegdOp: dagenTerug(31) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 0 }, platen, NU)).toBe(true)
  expect(herinneringNodig({ toegevoegdSindsKopie: 0, laatsteKopie: dagenTerug(29) }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 0, laatsteKopie: dagenTerug(30) }, platen, NU)).toBe(true)
})

test('zwijgt 7 dagen na wegtikken', () => {
  const platen = [maakPlaat({ toegevoegdOp: dagenTerug(60) })]
  expect(herinneringNodig({ toegevoegdSindsKopie: 20, herinneringWeggetikt: dagenTerug(6) }, platen, NU)).toBe(false)
  expect(herinneringNodig({ toegevoegdSindsKopie: 20, herinneringWeggetikt: dagenTerug(7) }, platen, NU)).toBe(true)
})
````

`tests/delen.test.ts`:

````ts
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
````

- [ ] **Step 2: Controleer dat de tests falen**

Run: `npx vitest run tests/reservekopie.test.ts tests/delen.test.ts`
Expected: FAIL, de modules bestaan niet.

- [ ] **Step 3: Schrijf de code**

`src/reservekopie.ts`:

````ts
import type { Draaibeurt, Hoes, Instellingen, Nummer, Plaat } from './types'

const VERSIE = 1
const DAG = 24 * 60 * 60 * 1000

export interface Kopie {
  gemaaktOp: string
  platen: Plaat[]
  draaibeurten: Draaibeurt[]
}

/** De melding is bedoeld om aan de gebruiker te tonen. */
export class KopieFout extends Error {}

function naarBase64(gegevens: ArrayBuffer): string {
  const bytes = new Uint8Array(gegevens)
  let tekst = ''
  // In stukken: te veel argumenten tegelijk laat fromCharCode vastlopen.
  for (let i = 0; i < bytes.length; i += 0x8000) tekst += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(tekst)
}

function vanBase64(tekst: string): ArrayBuffer {
  return Uint8Array.from(atob(tekst), (teken) => teken.charCodeAt(0)).buffer
}

export function maakKopie(platen: Plaat[], draaibeurten: Draaibeurt[], nu: Date): string {
  return JSON.stringify({
    app: 'platenkast',
    versie: VERSIE,
    gemaaktOp: nu.toISOString(),
    platen: platen.map(({ hoes, ...rest }) => ({
      ...rest,
      hoes: hoes && { type: hoes.type, base64: naarBase64(hoes.gegevens) },
    })),
    draaibeurten,
  })
}

type Ruw = Record<string, unknown>

function eis(voorwaarde: unknown): asserts voorwaarde {
  if (!voorwaarde) throw new KopieFout('Dit bestand is geen geldige reservekopie van Platenkast.')
}

function alsObject(waarde: unknown): Ruw {
  eis(typeof waarde === 'object' && waarde !== null)
  return waarde as Ruw
}

function alsTekst(waarde: unknown): string {
  eis(typeof waarde === 'string')
  return waarde
}

function alsLijst(waarde: unknown): unknown[] {
  eis(Array.isArray(waarde))
  return waarde
}

function alsTijdstip(waarde: unknown): string {
  const tekst = alsTekst(waarde)
  eis(!Number.isNaN(Date.parse(tekst)))
  return tekst
}

function leesHoes(waarde: unknown): Hoes {
  const ruw = alsObject(waarde)
  const base64 = alsTekst(ruw.base64)
  try {
    return { type: alsTekst(ruw.type), gegevens: vanBase64(base64) }
  } catch {
    return eis(false) as never
  }
}

function leesNummer(waarde: unknown): Nummer {
  const ruw = alsObject(waarde)
  return { positie: alsTekst(ruw.positie), titel: alsTekst(ruw.titel) }
}

function leesPlaat(waarde: unknown): Plaat {
  const ruw = alsObject(waarde)
  eis(ruw.jaar === undefined || typeof ruw.jaar === 'number')
  return {
    id: alsTekst(ruw.id),
    artiest: alsTekst(ruw.artiest),
    titel: alsTekst(ruw.titel),
    jaar: ruw.jaar,
    nummers: alsLijst(ruw.nummers).map(leesNummer),
    labels: alsLijst(ruw.labels).map(alsTekst),
    hoes: ruw.hoes === undefined ? undefined : leesHoes(ruw.hoes),
    musicbrainzId: ruw.musicbrainzId === undefined ? undefined : alsTekst(ruw.musicbrainzId),
    toegevoegdOp: alsTijdstip(ruw.toegevoegdOp),
  }
}

function leesDraaibeurt(waarde: unknown): Draaibeurt {
  const ruw = alsObject(waarde)
  const datum = alsTekst(ruw.datum)
  eis(/^\d{4}-\d{2}-\d{2}$/.test(datum))
  return { id: alsTekst(ruw.id), plaatId: alsTekst(ruw.plaatId), datum }
}

/** Controleert het hele bestand. Gooit een KopieFout als er iets niet klopt. */
export function leesKopie(tekst: string): Kopie {
  let inhoud: unknown
  try {
    inhoud = JSON.parse(tekst)
  } catch {
    eis(false)
  }
  const ruw = alsObject(inhoud)
  eis(ruw.app === 'platenkast' && typeof ruw.versie === 'number')
  if (ruw.versie > VERSIE) {
    throw new KopieFout('Deze reservekopie komt uit een nieuwere versie van de app. Sluit de app, open hem opnieuw en probeer het nog eens.')
  }
  return {
    gemaaktOp: alsTijdstip(ruw.gemaaktOp),
    platen: alsLijst(ruw.platen).map(leesPlaat),
    draaibeurten: alsLijst(ruw.draaibeurten).map(leesDraaibeurt),
  }
}

export function herinneringNodig(instellingen: Instellingen, platen: Plaat[], nu: Date): boolean {
  if (!platen.length) return false
  const dagenGeleden = (moment: string) => (nu.getTime() - Date.parse(moment)) / DAG
  const { herinneringWeggetikt, laatsteKopie, toegevoegdSindsKopie } = instellingen
  if (herinneringWeggetikt && dagenGeleden(herinneringWeggetikt) < 7) return false
  if (toegevoegdSindsKopie >= 10) return true
  const eerstePlaat = platen.map((plaat) => plaat.toegevoegdOp).sort()[0]
  return dagenGeleden(laatsteKopie ?? eerstePlaat) >= 30
}
````

`src/delen.ts`:

````ts
/** Opent het deelmenu. Geeft false als de gebruiker annuleert. */
export async function deelBestand(bestand: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand] })
      return true
    } catch (fout) {
      if ((fout as Error).name === 'AbortError') return false
      throw fout
    }
  }
  // Zonder deelmenu, bijvoorbeeld op een computer: gewoon downloaden.
  const url = URL.createObjectURL(bestand)
  const link = document.createElement('a')
  link.href = url
  link.download = bestand.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
````

- [ ] **Step 4: Controleer dat de tests slagen**

Run: `npx vitest run tests/reservekopie.test.ts tests/delen.test.ts && npm run typecheck`
Expected: 15 tests geslaagd, geen typefouten.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Maak en lees reservekopieën

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 7: Platen toevoegen

**Files:**
- Create: `src/afbeelding.ts`, `src/schermen/Labelkeuze.tsx`, `src/schermen/Plaatformulier.tsx`, `src/schermen/Toevoegen.tsx`
- Test: `tests/afbeelding.test.ts`, `tests/toevoegen.test.tsx`

**Interfaces:**
- Consumes: `Muziekdatabase`, `voorbeeldhoes`, `alleLabels`, `isDubbel`, `normaliseerLabels`, `Hoesbeeld`.
- Produces: `verklein(bestand: Blob): Promise<Hoes>`.
- Produces: `Plaatformulier` met props `{ begin: PlaatInvoer; bestaandeLabels: string[]; genreVoorstel?: string; opmerking?: string; isDubbel(artiest, titel): boolean; onOpslaan(invoer: PlaatInvoer): Promise<unknown>; onAnnuleer(): void }`.
- Produces: `Toevoegen` met props `{ platen: Plaat[]; database: Muziekdatabase; onOpslaan(invoer: PlaatInvoer): Promise<unknown> }`.

- [ ] **Step 1: Schrijf de tests**

`tests/afbeelding.test.ts`:

````ts
import { expect, test } from 'vitest'
import { passendeMaat } from '../src/afbeelding'

test('verkleint tot 1000 pixels en behoudt de verhouding', () => {
  expect(passendeMaat(4000, 3000)).toEqual({ breedte: 1000, hoogte: 750 })
  expect(passendeMaat(1500, 3000)).toEqual({ breedte: 500, hoogte: 1000 })
})

test('vergroot nooit', () => {
  expect(passendeMaat(500, 400)).toEqual({ breedte: 500, hoogte: 400 })
})
````

`tests/toevoegen.test.tsx`:

````tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Muziekdatabase } from '../src/muziekdatabase'
import { Toevoegen } from '../src/schermen/Toevoegen'
import type { Plaat } from '../src/types'
import { hoes, maakPlaat } from './hulp'

const album = { musicbrainzId: 'rg1', artiest: 'Miles Davis', titel: 'Kind of Blue', jaar: 1959, soort: 'Album' }

function toon(velden: Partial<Muziekdatabase> = {}, platen: Plaat[] = [], onOpslaan = vi.fn(async () => {})) {
  const database: Muziekdatabase = {
    zoek: async () => [album],
    haalNummers: async () => [{ positie: 'A1', titel: 'So What' }],
    haalGenre: async () => 'modal jazz',
    haalHoes: async () => hoes(1),
    ...velden,
  }
  render(<Toevoegen platen={platen} database={database} onOpslaan={onOpslaan} />)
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
````

- [ ] **Step 2: Controleer dat de tests falen**

Run: `npx vitest run tests/afbeelding.test.ts tests/toevoegen.test.tsx`
Expected: FAIL, de modules bestaan niet.

- [ ] **Step 3: Schrijf de code**

`src/afbeelding.ts`:

````ts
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
````

`src/schermen/Labelkeuze.tsx`:

````tsx
import { useState } from 'react'
import { normaliseerLabels } from '../kiezen'

interface Props {
  gekozen: string[]
  bestaande: string[]
  voorstel?: string
  onWijzig(labels: string[]): void
}

export function Labelkeuze({ gekozen, bestaande, voorstel, onWijzig }: Props) {
  const [nieuw, setNieuw] = useState('')
  const opties = normaliseerLabels([...(voorstel ? [voorstel] : []), ...bestaande, ...gekozen])

  function wissel(label: string) {
    onWijzig(gekozen.includes(label) ? gekozen.filter((l) => l !== label) : [...gekozen, label])
  }

  function voegToe() {
    onWijzig(normaliseerLabels([...gekozen, nieuw]))
    setNieuw('')
  }

  return (
    <fieldset>
      <legend>Labels</legend>
      <div className="labels">
        {opties.map((label) => (
          <button
            key={label}
            type="button"
            className="label"
            aria-pressed={gekozen.includes(label)}
            onClick={() => wissel(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="rij">
        <input
          aria-label="Nieuw label"
          placeholder="Nieuw label, zoals zondagochtend"
          value={nieuw}
          onChange={(e) => setNieuw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            voegToe()
          }}
        />
        <button type="button" onClick={voegToe} disabled={!nieuw.trim()}>
          Voeg toe
        </button>
      </div>
    </fieldset>
  )
}
````

`src/schermen/Plaatformulier.tsx`:

````tsx
import { type FormEvent, useState } from 'react'
import { verklein } from '../afbeelding'
import { normaliseerLabels } from '../kiezen'
import type { Nummer, PlaatInvoer } from '../types'
import { Hoesbeeld } from './Hoesbeeld'
import { Labelkeuze } from './Labelkeuze'

interface Props {
  begin: PlaatInvoer
  bestaandeLabels: string[]
  genreVoorstel?: string
  /** Opmerking vooraf, bijvoorbeeld dat het ophalen deels mislukte. */
  opmerking?: string
  isDubbel(artiest: string, titel: string): boolean
  onOpslaan(invoer: PlaatInvoer): Promise<unknown>
  onAnnuleer(): void
}

export function Plaatformulier(props: Props) {
  const { begin, bestaandeLabels, genreVoorstel, opmerking, isDubbel, onOpslaan, onAnnuleer } = props
  const [artiest, setArtiest] = useState(begin.artiest)
  const [titel, setTitel] = useState(begin.titel)
  const [jaar, setJaar] = useState(begin.jaar?.toString() ?? '')
  const [nummers, setNummers] = useState(begin.nummers)
  const [labels, setLabels] = useState(begin.labels)
  const [hoes, setHoes] = useState(begin.hoes)
  const [melding, setMelding] = useState<string>()
  /** Artiest en titel waarvoor de waarschuwing al getoond is. */
  const [gewaarschuwd, setGewaarschuwd] = useState<string>()
  const [bezig, setBezig] = useState(false)

  const sleutel = `${artiest.trim()}\n${titel.trim()}`
  const tochOpslaan = gewaarschuwd === sleutel

  function wijzigNummer(plek: number, velden: Partial<Nummer>) {
    setNummers(nummers.map((nummer, i) => (i === plek ? { ...nummer, ...velden } : nummer)))
  }

  async function kiesFoto(bestand: File | undefined) {
    if (!bestand) return
    try {
      setHoes(await verklein(bestand))
      setMelding(undefined)
    } catch {
      setMelding('Deze foto kan niet worden gelezen. Probeer een andere.')
    }
  }

  async function opslaan(e: FormEvent) {
    e.preventDefault()
    if (!artiest.trim() || !titel.trim()) return setMelding('Vul een artiest en een titel in.')
    if (jaar.trim() && !/^\d{4}$/.test(jaar.trim())) return setMelding('Vul het jaar in met vier cijfers, of laat het leeg.')
    if (!tochOpslaan && isDubbel(artiest, titel)) {
      setGewaarschuwd(sleutel)
      return setMelding('Je hebt al een plaat met deze artiest en titel.')
    }
    setBezig(true)
    try {
      await onOpslaan({
        artiest: artiest.trim(),
        titel: titel.trim(),
        jaar: jaar.trim() ? Number(jaar) : undefined,
        nummers: nummers
          .map((nummer) => ({ positie: nummer.positie.trim(), titel: nummer.titel.trim() }))
          .filter((nummer) => nummer.titel),
        labels: normaliseerLabels(labels),
        hoes,
        musicbrainzId: begin.musicbrainzId,
      })
    } catch {
      setMelding('Opslaan is niet gelukt. Controleer of er nog ruimte vrij is op je telefoon en probeer het opnieuw.')
      setBezig(false)
    }
  }

  return (
    <form className="formulier" onSubmit={opslaan} noValidate>
      {opmerking && <p className="opmerking">{opmerking}</p>}
      <Hoesbeeld hoes={hoes} artiest={artiest || 'Artiest'} titel={titel || 'Titel'} />
      <label className="knop">
        {hoes ? 'Andere foto kiezen' : 'Foto van de hoes toevoegen'}
        <input type="file" accept="image/*" className="onzichtbaar" onChange={(e) => kiesFoto(e.target.files?.[0])} />
      </label>
      <label>
        Artiest
        <input value={artiest} onChange={(e) => setArtiest(e.target.value)} />
      </label>
      <label>
        Titel
        <input value={titel} onChange={(e) => setTitel(e.target.value)} />
      </label>
      <label>
        Jaar
        <input inputMode="numeric" value={jaar} onChange={(e) => setJaar(e.target.value)} />
      </label>
      <Labelkeuze gekozen={labels} bestaande={bestaandeLabels} voorstel={genreVoorstel} onWijzig={setLabels} />
      <fieldset>
        <legend>Nummers</legend>
        {nummers.map((nummer, i) => (
          <div className="rij" key={i}>
            <input
              className="positie"
              aria-label={`Positie van nummer ${i + 1}`}
              placeholder="A1"
              value={nummer.positie}
              onChange={(e) => wijzigNummer(i, { positie: e.target.value })}
            />
            <input
              aria-label={`Titel van nummer ${i + 1}`}
              value={nummer.titel}
              onChange={(e) => wijzigNummer(i, { titel: e.target.value })}
            />
            <button
              type="button"
              className="stil"
              aria-label={`Verwijder nummer ${i + 1}`}
              onClick={() => setNummers(nummers.filter((_, plek) => plek !== i))}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setNummers([...nummers, { positie: '', titel: '' }])}>
          Nummer toevoegen
        </button>
      </fieldset>
      {melding && (
        <p className="melding" role="alert">
          {melding}
        </p>
      )}
      <div className="rij">
        <button type="submit" className="hoofdknop" disabled={bezig}>
          {tochOpslaan ? 'Toch opslaan' : 'Opslaan'}
        </button>
        <button type="button" onClick={onAnnuleer}>
          Annuleren
        </button>
      </div>
    </form>
  )
}
````

`src/schermen/Toevoegen.tsx`:

````tsx
import { type FormEvent, useState } from 'react'
import { alleLabels, isDubbel } from '../kiezen'
import { type Muziekdatabase, voorbeeldhoes, type Zoekresultaat } from '../muziekdatabase'
import type { Plaat, PlaatInvoer } from '../types'
import { Plaatformulier } from './Plaatformulier'

interface Props {
  platen: Plaat[]
  database: Muziekdatabase
  onOpslaan(invoer: PlaatInvoer): Promise<unknown>
}

interface Invulling {
  begin: PlaatInvoer
  genreVoorstel?: string
  opmerking?: string
}

type Zoekstand = 'rust' | 'zoekt' | 'klaar' | 'fout' | 'haalt op'

const LEEG: PlaatInvoer = { artiest: '', titel: '', nummers: [], labels: [] }

export function Toevoegen({ platen, database, onOpslaan }: Props) {
  const [tekst, setTekst] = useState('')
  const [stand, setStand] = useState<Zoekstand>('rust')
  const [resultaten, setResultaten] = useState<Zoekresultaat[]>([])
  const [invulling, setInvulling] = useState<Invulling>()

  async function zoek(e?: FormEvent) {
    e?.preventDefault()
    if (!tekst.trim()) return
    setStand('zoekt')
    setResultaten([])
    try {
      setResultaten(await database.zoek(tekst))
      setStand('klaar')
    } catch {
      setStand('fout')
    }
  }

  async function kies(album: Zoekresultaat) {
    setStand('haalt op')
    const [nummers, genre, hoes] = await Promise.allSettled([
      database.haalNummers(album.musicbrainzId),
      database.haalGenre(album.musicbrainzId),
      database.haalHoes(album.musicbrainzId),
    ])
    const mislukt = [nummers.status === 'rejected' && 'de nummers', hoes.status === 'rejected' && 'de hoes'].filter(Boolean)
    setInvulling({
      begin: {
        artiest: album.artiest,
        titel: album.titel,
        jaar: album.jaar,
        nummers: nummers.status === 'fulfilled' ? nummers.value : [],
        labels: [],
        hoes: hoes.status === 'fulfilled' ? hoes.value : undefined,
        musicbrainzId: album.musicbrainzId,
      },
      genreVoorstel: genre.status === 'fulfilled' ? genre.value : undefined,
      opmerking: mislukt.length
        ? `Het ophalen van ${mislukt.join(' en ')} is niet gelukt. Je kunt de plaat wel opslaan.`
        : undefined,
    })
    setStand('klaar')
  }

  if (invulling) {
    return (
      <main className="scherm">
        <h1>Plaat toevoegen</h1>
        <Plaatformulier
          {...invulling}
          bestaandeLabels={alleLabels(platen)}
          isDubbel={(artiest, titel) => isDubbel(platen, artiest, titel)}
          onOpslaan={onOpslaan}
          onAnnuleer={() => setInvulling(undefined)}
        />
      </main>
    )
  }

  if (stand === 'haalt op') {
    return (
      <main className="scherm">
        <p role="status">Hoes en nummers ophalen…</p>
      </main>
    )
  }

  const zelfInvoeren = (
    <button type="button" onClick={() => setInvulling({ begin: LEEG })}>
      Zelf invoeren
    </button>
  )

  return (
    <main className="scherm">
      <h1>Plaat toevoegen</h1>
      <form className="rij" role="search" onSubmit={zoek}>
        <input
          type="search"
          aria-label="Artiest of album"
          placeholder="Artiest of album"
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
        />
        <button type="submit" className="hoofdknop" disabled={stand === 'zoekt'}>
          Zoeken
        </button>
      </form>
      {stand === 'zoekt' && <p role="status">Zoeken…</p>}
      {stand === 'fout' && (
        <div className="melding" role="alert">
          <p>Zoeken is niet gelukt. Controleer je internetverbinding.</p>
          <button type="button" onClick={() => zoek()}>
            Opnieuw proberen
          </button>
        </div>
      )}
      {stand === 'klaar' && !resultaten.length && <p role="status">Niets gevonden. Probeer minder woorden.</p>}
      <ul className="resultaten">
        {resultaten.map((album) => (
          <li key={album.musicbrainzId}>
            <button type="button" className="resultaat" onClick={() => kies(album)}>
              <img
                src={voorbeeldhoes(album.musicbrainzId)}
                alt=""
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.visibility = 'hidden'
                }}
              />
              <span>
                <strong>{album.titel}</strong>
                <span>{album.artiest}</span>
                <span className="zacht">
                  {[album.jaar, album.soort !== 'Album' && album.soort].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {zelfInvoeren}
    </main>
  )
}
````

- [ ] **Step 4: Controleer dat de tests slagen**

Run: `npx vitest run tests/afbeelding.test.ts tests/toevoegen.test.tsx && npm run typecheck`
Expected: 10 tests geslaagd, geen typefouten.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Voeg platen toe via zoeken of met de hand

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 8: Bladeren, plaat, instellingen en de hele app

**Files:**
- Create: `src/collectie.ts`, `src/schermen/Bladeren.tsx`, `src/schermen/PlaatScherm.tsx`, `src/schermen/InstellingenScherm.tsx`, `src/App.tsx`
- Modify: `src/main.tsx` (volledig vervangen)
- Delete: `src/Proef.tsx`
- Test: `e2e/hoofdroutes.cjs`

**Interfaces:**
- Consumes: alles uit taak 2 tot en met 7.
- Produces: `useCollectie(opslag): { collectie?, laadfout, acties }` en `App` met props `{ opslag: Opslag; database: Muziekdatabase }`.

- [ ] **Step 1: Schrijf de browserronde**

`e2e/hoofdroutes.cjs`:

````js
// Loopt de hoofdroutes na in Chromium op iPhone-formaat, op de gebouwde app.
// Vooraf: npm run build. Playwright is in de omgeving geïnstalleerd, niet in het project.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { mkdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { chromium, devices } = require('playwright')

const ADRES = 'http://localhost:4173/'
const MAP = join(__dirname, 'schermen')
const HOES = readFileSync(join(__dirname, '../public/icoon-512.png'))
const CORS = { 'access-control-allow-origin': '*' }

const ALBUMS = [
  { id: 'rg1', title: 'Kind of Blue', jaar: '1959-08-17', artiest: 'Miles Davis' },
  { id: 'rg2', title: 'Abbey Road', jaar: '1969-09-26', artiest: 'The Beatles' },
]

async function nepMuziekdatabase(context) {
  await context.route('https://musicbrainz.org/**', (route) => {
    const adres = new URL(route.request().url())
    const json = (body) => route.fulfill({ json: body, headers: CORS })
    if (adres.pathname.endsWith('/release-group')) {
      const vraag = adres.searchParams.get('query')
      const gevonden = ALBUMS.filter((album) => vraag.includes(album.title.toLowerCase().split(' ')[0]))
      return json({
        'release-groups': gevonden.map((album) => ({
          id: album.id,
          title: album.title,
          'first-release-date': album.jaar,
          'primary-type': 'Album',
          'artist-credit': [{ name: album.artiest }],
        })),
      })
    }
    if (adres.pathname.includes('/release-group/')) return json({ genres: [{ name: 'jazz', count: 3 }] })
    if (adres.pathname.endsWith('/release')) return json({ releases: [{ id: 'r1', media: [{ format: '12" Vinyl' }] }] })
    return json({ media: [{ tracks: [{ number: 'A1', title: 'Eerste nummer' }] }] })
  })
  await context.route('https://coverartarchive.org/**', (route) =>
    route.fulfill({ body: HOES, contentType: 'image/png', headers: CORS }),
  )
}

async function wachtOpServer() {
  for (let i = 0; i < 50; i++) {
    if (await fetch(ADRES).then((r) => r.ok, () => false)) return
    await new Promise((klaar) => setTimeout(klaar, 100))
  }
  throw new Error('De server start niet.')
}

async function main() {
  mkdirSync(MAP, { recursive: true })
  const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true })
  const browser = await chromium.launch()
  try {
    await wachtOpServer()
    const { defaultBrowserType: _, ...iphone } = devices['iPhone 13']

    const safari = await browser.newPage(iphone)
    await safari.goto(ADRES)
    await safari.getByRole('heading', { name: 'Zet Platenkast op je beginscherm' }).waitFor()
    await safari.screenshot({ path: join(MAP, '1-installatie.png') })
    console.log('ok  buiten het beginscherm alleen installatiehulp')

    const context = await browser.newContext(iphone)
    await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await nepMuziekdatabase(context)
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    const fouten = []
    page.on('pageerror', (fout) => fouten.push(String(fout)))
    const knop = (name) => page.getByRole('button', { name, exact: true })
    const tab = (name) => page.getByRole('navigation').getByRole('button', { name })
    const kop = (name) => page.getByRole('heading', { name, exact: true }).waitFor()

    await page.goto(ADRES)
    await knop('Eerste plaat toevoegen').click()
    for (const { zoek, titel, label } of [
      { zoek: 'kind', titel: 'Kind of Blue', label: 'rustig' },
      { zoek: 'abbey', titel: 'Abbey Road', label: 'zondagochtend' },
    ]) {
      await tab('Toevoegen').click()
      await page.getByLabel('Artiest of album').fill(zoek)
      await knop('Zoeken').click()
      await page.getByRole('button', { name: titel }).click()
      await page.getByLabel('Nieuw label').fill(label)
      await page.getByLabel('Nieuw label').press('Enter')
      await page.screenshot({ path: join(MAP, `2-toevoegen-${zoek}.png`), fullPage: true })
      await knop('Opslaan').click()
      await kop(titel)
    }
    await tab('Toevoegen').click()
    await knop('Zelf invoeren').click()
    await page.getByLabel('Artiest', { exact: true }).fill('Nina Simone')
    await page.getByLabel('Titel', { exact: true }).fill('Pastel Blues')
    await page.locator('input[type=file]').setInputFiles(join(__dirname, '../public/icoon-512.png'))
    await page.getByAltText(/Hoes van Pastel Blues/).waitFor()
    await knop('Opslaan').click()
    await kop('Pastel Blues')
    console.log('ok  toevoegen via zoeken en met de hand')

    // Op artiest: Beatles, Miles Davis, Nina Simone. Vegen is horizontaal scrollen.
    const bak = page.locator('.bak')
    await bak.evaluate((el) => el.scrollTo({ left: 0 }))
    await kop('Abbey Road')
    await bak.evaluate((el) => el.scrollTo({ left: el.clientWidth }))
    await kop('Kind of Blue')
    await page.screenshot({ path: join(MAP, '3-bladeren.png') })
    console.log('ok  bladeren')

    await knop('Deze draai ik').click()
    await page.getByText('Laatst gedraaid op').waitFor()
    await kop('Kind of Blue')
    await knop('Vandaag gedraaid').click()
    await page.getByText('Nog niet gedraaid').waitFor()
    await knop('Deze draai ik').click()
    await knop('Vandaag gedraaid').waitFor()
    await page.getByLabel('Volgorde').selectOption('langNietGedraaid')
    await kop('Abbey Road')
    await knop('Deze draai ik').click()
    await page.getByRole('button', { name: 'Open Abbey Road van The Beatles' }).click()
    await page.getByRole('button', { name: /Verwijder draaibeurt/ }).waitFor()
    await knop('‹ Terug').click()
    await kop('Abbey Road')
    await knop('Vandaag gedraaid').click()
    await page.getByLabel('Volgorde').selectOption('artiest')
    await page.getByLabel('Volgorde').selectOption('langNietGedraaid')
    await kop('Abbey Road')
    await bak.evaluate((el) => el.scrollTo({ left: 2 * el.clientWidth }))
    await kop('Kind of Blue')
    console.log('ok  draaien, ongedaan maken en lang niet gedraaid')

    await knop('Verras me').click()
    await page.waitForFunction(() => document.querySelector('.bijschrift h1').textContent !== 'Kind of Blue')
    await knop('rustig').click()
    await kop('Kind of Blue')
    assert.equal(await knop('Verras me').isDisabled(), true)
    await knop('zondagochtend').click()
    await knop('Filter wissen').click()
    console.log('ok  verras me en filteren')

    await page.getByLabel('Volgorde').selectOption('artiest')
    await page.getByRole('button', { name: 'Open Abbey Road van The Beatles' }).click()
    await page.getByText('Eerste nummer').waitFor()
    await page.screenshot({ path: join(MAP, '4-plaat.png'), fullPage: true })
    await knop('Aanpassen').click()
    await page.getByLabel('Jaar').fill('1970')
    await knop('Opslaan').click()
    await page.getByText('The Beatles · 1970').waitFor()
    console.log('ok  plaat bekijken en aanpassen')

    await tab('Instellingen').click()
    const [download] = await Promise.all([page.waitForEvent('download'), knop('Reservekopie maken').click()])
    const kopie = await download.path()
    await page.getByText('Reservekopie gemaakt.').waitFor()
    await page.screenshot({ path: join(MAP, '5-instellingen.png') })
    await tab('Bladeren').click()
    await page.getByRole('button', { name: 'Open Abbey Road van The Beatles' }).click()
    await knop('Verwijderen').click()
    await knop('Ja, verwijderen').click()
    await kop('Kind of Blue')
    await tab('Instellingen').click()
    await page.getByText('Je hebt 2 platen').waitFor()
    const bestand = page.locator('input[type=file]')
    await bestand.setInputFiles({ name: 'fout.json', mimeType: 'application/json', buffer: Buffer.from('hallo') })
    await page.getByText('geen geldige reservekopie').waitFor()
    await bestand.setInputFiles({ name: 'kopie.json', mimeType: 'application/json', buffer: readFileSync(kopie) })
    await knop('Vervang mijn collectie').click()
    await page.getByText('Je hebt 3 platen').waitFor()
    console.log('ok  verwijderen, reservekopie maken en terugzetten')

    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    await kop('Abbey Road')
    const breedte = await page.getByAltText('Hoes van Abbey Road van The Beatles').evaluate(async (img) => {
      await img.decode()
      return img.naturalWidth
    })
    assert.equal(breedte, 512)
    console.log('ok  offline openen met hoezen')
    assert.deepEqual(fouten, [])
  } finally {
    await browser.close()
    process.kill(-server.pid)
  }
}

main().catch((fout) => {
  console.error(fout)
  process.exit(1)
})
````

- [ ] **Step 2: Controleer dat de browserronde faalt**

Run: `npm run build && npm run e2e`
Expected: de eerste controle slaagt, daarna FAIL: de knop "Eerste plaat toevoegen" bestaat niet.

- [ ] **Step 3: Schrijf de code**

`src/collectie.ts`:

````ts
import { useEffect, useMemo, useState } from 'react'
import { kalenderdag } from './datum'
import type { Opslag } from './opslag'
import type { Kopie } from './reservekopie'
import type { Collectie, Draaibeurt, Instellingen, Plaat, PlaatInvoer } from './types'

export type Acties = ReturnType<typeof maakActies>

type Bijwerken = (wijziging: (oud: Collectie) => Collectie) => void

/** Elke actie schrijft eerst naar de opslag en werkt daarna pas het scherm bij. */
function maakActies(opslag: Opslag, bijwerken: Bijwerken) {
  async function bewaarInstellingen(instellingen: Instellingen) {
    await opslag.bewaarInstellingen(instellingen)
    bijwerken((oud) => ({ ...oud, instellingen }))
  }

  return {
    async voegToe(invoer: PlaatInvoer): Promise<Plaat> {
      const plaat: Plaat = { ...invoer, id: crypto.randomUUID(), toegevoegdOp: new Date().toISOString() }
      await opslag.voegToe(plaat)
      bijwerken((oud) => ({
        ...oud,
        platen: [...oud.platen, plaat],
        instellingen: { ...oud.instellingen, toegevoegdSindsKopie: oud.instellingen.toegevoegdSindsKopie + 1 },
      }))
      return plaat
    },

    async wijzig(plaat: Plaat) {
      await opslag.wijzig(plaat)
      bijwerken((oud) => ({ ...oud, platen: oud.platen.map((p) => (p.id === plaat.id ? plaat : p)) }))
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
````

`src/schermen/Bladeren.tsx`:

````tsx
import { useLayoutEffect, useRef, useState } from 'react'
import { kalenderdag, toonDatum } from '../datum'
import { alleLabels, filterOpLabels, kiesWillekeurig, laatstGedraaid, sorteer, type Volgorde } from '../kiezen'
import type { Collectie } from '../types'
import { Hoesbeeld } from './Hoesbeeld'

export interface Bladerstand {
  labels: string[]
  volgorde: Volgorde
  plaatId?: string
}

interface Props {
  collectie: Collectie
  stand: Bladerstand
  onStand(stand: Bladerstand): void
  onOpen(plaatId: string): void
  onDraai(plaatId: string): void
  onDraaiOngedaan(draaibeurtId: string): void
  onToevoegen(): void
}

/** De volgorde ligt vast tot het filter of de volgorde wijzigt, zodat draaien niets verschuift. */
function maakRij({ platen, draaibeurten }: Collectie, labels: string[], volgorde: Volgorde): string[] {
  return sorteer(filterOpLabels(platen, labels), volgorde, laatstGedraaid(draaibeurten)).map((plaat) => plaat.id)
}

export function Bladeren(props: Props) {
  const { collectie, stand, onStand, onOpen, onDraai, onDraaiOngedaan, onToevoegen } = props
  const labels = alleLabels(collectie.platen)
  // Een label kan intussen van de laatste plaat zijn verdwenen.
  const gekozen = stand.labels.filter((label) => labels.includes(label))
  const [rij, setRij] = useState(() => maakRij(collectie, gekozen, stand.volgorde))
  const bak = useRef<HTMLDivElement>(null)

  const plek = Math.max(0, rij.indexOf(stand.plaatId ?? ''))
  const perId = new Map(collectie.platen.map((plaat) => [plaat.id, plaat]))
  const plaat = perId.get(rij[plek])

  function schuifNaar(nieuwePlek: number) {
    if (bak.current) bak.current.scrollLeft = nieuwePlek * bak.current.clientWidth
  }

  // Bij openen en na een nieuwe rij staat de juiste plaat meteen in beeld.
  useLayoutEffect(() => schuifNaar(plek), [rij])

  function herschik(nieuw: Pick<Bladerstand, 'labels' | 'volgorde'>) {
    setRij(maakRij(collectie, nieuw.labels, nieuw.volgorde))
    onStand({ ...nieuw, plaatId: undefined })
  }

  function volgScroll() {
    const { scrollLeft, clientWidth } = bak.current!
    const id = rij[Math.round(scrollLeft / clientWidth)]
    if (id && id !== plaat?.id) onStand({ labels: gekozen, volgorde: stand.volgorde, plaatId: id })
  }

  function verras() {
    const id = kiesWillekeurig(rij, plaat?.id)
    if (!id) return
    onStand({ labels: gekozen, volgorde: stand.volgorde, plaatId: id })
    schuifNaar(rij.indexOf(id))
  }

  if (!collectie.platen.length) {
    return (
      <main className="scherm leeg">
        <h1>Je platenkast is nog leeg</h1>
        <p>Zoek je eerste plaat op artiest of album.</p>
        <button type="button" className="hoofdknop" onClick={onToevoegen}>
          Eerste plaat toevoegen
        </button>
      </main>
    )
  }

  const laatst = plaat && laatstGedraaid(collectie.draaibeurten).get(plaat.id)
  const vandaagId = plaat && `${plaat.id}:${kalenderdag()}`
  const vandaagGedraaid = collectie.draaibeurten.some((beurt) => beurt.id === vandaagId)

  return (
    <main className="bladeren">
      <div className="balk">
        {labels.length > 0 && (
          <div className="labels labels-schuif" role="group" aria-label="Filter op labels">
            {labels.map((label) => (
              <button
                key={label}
                type="button"
                className="label"
                aria-pressed={gekozen.includes(label)}
                onClick={() =>
                  herschik({
                    volgorde: stand.volgorde,
                    labels: gekozen.includes(label) ? gekozen.filter((l) => l !== label) : [...gekozen, label],
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <label className="volgorde">
          Volgorde
          <select
            value={stand.volgorde}
            onChange={(e) => herschik({ labels: gekozen, volgorde: e.target.value as Volgorde })}
          >
            <option value="artiest">Artiest</option>
            <option value="langNietGedraaid">Lang niet gedraaid</option>
          </select>
        </label>
      </div>
      {plaat ? (
        <>
          <div className="bak" ref={bak} onScroll={volgScroll}>
            {rij.map((id, i) => {
              const p = perId.get(id)
              return (
                <button
                  key={id}
                  type="button"
                  className="vak"
                  aria-label={`Open ${p?.titel} van ${p?.artiest}`}
                  aria-hidden={i !== plek}
                  tabIndex={i === plek ? 0 : -1}
                  onClick={() => onOpen(id)}
                >
                  {/* Alleen de hoezen in de buurt laden, dat scheelt geheugen. */}
                  {p && Math.abs(i - plek) <= 2 && <Hoesbeeld hoes={p.hoes} artiest={p.artiest} titel={p.titel} />}
                </button>
              )
            })}
          </div>
          <section className="bijschrift" aria-live="polite">
            <h1>{plaat.titel}</h1>
            <p>{[plaat.artiest, plaat.jaar].filter(Boolean).join(' · ')}</p>
            <p className="zacht">{laatst ? `Laatst gedraaid op ${toonDatum(laatst)}` : 'Nog niet gedraaid'}</p>
          </section>
          <div className="rij knoppen">
            <button
              type="button"
              className="hoofdknop"
              aria-pressed={vandaagGedraaid}
              onClick={() => (vandaagGedraaid ? onDraaiOngedaan(vandaagId!) : onDraai(plaat.id))}
            >
              {vandaagGedraaid ? 'Vandaag gedraaid' : 'Deze draai ik'}
            </button>
            <button type="button" onClick={verras} disabled={rij.length < 2}>
              Verras me
            </button>
          </div>
        </>
      ) : (
        <div className="leeg">
          <p>Geen platen met deze labels samen.</p>
          <button type="button" onClick={() => herschik({ labels: [], volgorde: stand.volgorde })}>
            Filter wissen
          </button>
        </div>
      )}
    </main>
  )
}
````

`src/schermen/PlaatScherm.tsx`:

````tsx
import { useState } from 'react'
import { toonDatum } from '../datum'
import { alleLabels, isDubbel } from '../kiezen'
import type { Collectie, Plaat } from '../types'
import { Hoesbeeld } from './Hoesbeeld'
import { Plaatformulier } from './Plaatformulier'

interface Props {
  plaat: Plaat
  collectie: Collectie
  onWijzig(plaat: Plaat): Promise<unknown>
  onVerwijder(): void
  onVerwijderDraaibeurt(id: string): void
  onTerug(): void
}

export function PlaatScherm({ plaat, collectie, onWijzig, onVerwijder, onVerwijderDraaibeurt, onTerug }: Props) {
  const [stand, setStand] = useState<'bekijken' | 'aanpassen' | 'verwijderen'>('bekijken')
  const beurten = collectie.draaibeurten
    .filter((beurt) => beurt.plaatId === plaat.id)
    .sort((a, b) => b.datum.localeCompare(a.datum))

  if (stand === 'aanpassen') {
    const andere = collectie.platen.filter((ander) => ander.id !== plaat.id)
    return (
      <main className="scherm">
        <h1>Plaat aanpassen</h1>
        <Plaatformulier
          begin={plaat}
          bestaandeLabels={alleLabels(collectie.platen)}
          isDubbel={(artiest, titel) => isDubbel(andere, artiest, titel)}
          onOpslaan={async (invoer) => {
            await onWijzig({ ...plaat, ...invoer })
            setStand('bekijken')
          }}
          onAnnuleer={() => setStand('bekijken')}
        />
      </main>
    )
  }

  return (
    <main className="scherm">
      <button type="button" className="stil" onClick={onTerug}>
        ‹ Terug
      </button>
      <Hoesbeeld hoes={plaat.hoes} artiest={plaat.artiest} titel={plaat.titel} />
      <h1>{plaat.titel}</h1>
      <p>{[plaat.artiest, plaat.jaar].filter(Boolean).join(' · ')}</p>
      {plaat.labels.length > 0 && (
        <ul className="labels">
          {plaat.labels.map((label) => (
            <li key={label} className="label">
              {label}
            </li>
          ))}
        </ul>
      )}
      {plaat.nummers.length > 0 && (
        <section>
          <h2>Nummers</h2>
          <ul className="lijst">
            {plaat.nummers.map((nummer, i) => (
              <li key={i}>
                <span className="positie zacht">{nummer.positie}</span>
                <span>{nummer.titel}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Gedraaid</h2>
        {beurten.length ? (
          <ul className="lijst">
            {beurten.map((beurt) => (
              <li key={beurt.id}>
                <span>{toonDatum(beurt.datum)}</span>
                <button
                  type="button"
                  className="stil"
                  aria-label={`Verwijder draaibeurt van ${toonDatum(beurt.datum)}`}
                  onClick={() => onVerwijderDraaibeurt(beurt.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="zacht">Nog niet gedraaid</p>
        )}
      </section>
      {stand === 'verwijderen' ? (
        <div className="melding" role="alert">
          <p>Deze plaat en zijn draaidatums verwijderen? Dit kun je niet terugdraaien.</p>
          <div className="rij">
            <button type="button" className="gevaar" onClick={onVerwijder}>
              Ja, verwijderen
            </button>
            <button type="button" onClick={() => setStand('bekijken')}>
              Nee, bewaren
            </button>
          </div>
        </div>
      ) : (
        <div className="rij">
          <button type="button" onClick={() => setStand('aanpassen')}>
            Aanpassen
          </button>
          <button type="button" onClick={() => setStand('verwijderen')}>
            Verwijderen
          </button>
        </div>
      )}
    </main>
  )
}
````

`src/schermen/InstellingenScherm.tsx`:

````tsx
import { type ChangeEvent, useState } from 'react'
import { kalenderdag, toonDatum } from '../datum'
import { deelBestand } from '../delen'
import { type Kopie, KopieFout, leesKopie, maakKopie } from '../reservekopie'
import type { Collectie } from '../types'

interface Props {
  collectie: Collectie
  onKopieGemaakt(): Promise<unknown>
  onZetTerug(kopie: Kopie): Promise<unknown>
}

const aantalPlaten = (aantal: number) => (aantal === 1 ? '1 plaat' : `${aantal} platen`)
const dag = (moment: string) => toonDatum(kalenderdag(new Date(moment)))

export function InstellingenScherm({ collectie, onKopieGemaakt, onZetTerug }: Props) {
  const [gekozen, setGekozen] = useState<Kopie>()
  const [melding, setMelding] = useState<string>()
  const { platen, draaibeurten, instellingen } = collectie

  async function maak() {
    setMelding(undefined)
    const nu = new Date()
    const bestand = new File([maakKopie(platen, draaibeurten, nu)], `platenkast-${kalenderdag(nu)}.json`, {
      type: 'application/json',
    })
    try {
      if (!(await deelBestand(bestand))) return
      await onKopieGemaakt()
      setMelding('Reservekopie gemaakt.')
    } catch {
      setMelding('De reservekopie is niet gelukt. Probeer het opnieuw.')
    }
  }

  async function kies(e: ChangeEvent<HTMLInputElement>) {
    const bestand = e.target.files?.[0]
    e.target.value = '' // Zo kan hetzelfde bestand opnieuw gekozen worden.
    if (!bestand) return
    setMelding(undefined)
    setGekozen(undefined)
    try {
      setGekozen(leesKopie(await bestand.text()))
    } catch (fout) {
      setMelding(fout instanceof KopieFout ? fout.message : 'Dit bestand kan niet worden gelezen.')
    }
  }

  async function zetTerug(kopie: Kopie) {
    try {
      await onZetTerug(kopie)
      setMelding(`Teruggezet: ${aantalPlaten(kopie.platen.length)}.`)
    } catch {
      setMelding('Terugzetten is niet gelukt. Je collectie is niet gewijzigd.')
    }
    setGekozen(undefined)
  }

  return (
    <main className="scherm">
      <h1>Instellingen</h1>
      <p>Je hebt {aantalPlaten(platen.length)} in je platenkast.</p>
      <h2>Reservekopie</h2>
      <p>
        Je collectie staat alleen op deze telefoon. Bewaar af en toe een kopie, bijvoorbeeld in iCloud Drive via
        ‘Bewaar in Bestanden’.
      </p>
      <p className="zacht">
        {instellingen.laatsteKopie ? `Laatste kopie: ${dag(instellingen.laatsteKopie)}` : 'Nog geen kopie gemaakt'}
      </p>
      <button type="button" className="hoofdknop" onClick={maak} disabled={!platen.length}>
        Reservekopie maken
      </button>
      <label className="knop">
        Reservekopie terugzetten
        <input type="file" accept=".json,application/json" className="onzichtbaar" onChange={kies} />
      </label>
      {gekozen && (
        <div className="melding" role="alert">
          <p>
            In deze kopie van {dag(gekozen.gemaaktOp)} zit{gekozen.platen.length === 1 ? '' : 'ten'}{' '}
            {aantalPlaten(gekozen.platen.length)}. Terugzetten vervangt je huidige collectie van{' '}
            {aantalPlaten(platen.length)}.
          </p>
          <div className="rij">
            <button type="button" className="gevaar" onClick={() => zetTerug(gekozen)}>
              Vervang mijn collectie
            </button>
            <button type="button" onClick={() => setGekozen(undefined)}>
              Annuleren
            </button>
          </div>
        </div>
      )}
      {melding && (
        <p className="opmerking" role="status">
          {melding}
        </p>
      )}
    </main>
  )
}
````

`src/App.tsx`:

````tsx
import { useState } from 'react'
import { useCollectie } from './collectie'
import type { Muziekdatabase } from './muziekdatabase'
import type { Opslag } from './opslag'
import { herinneringNodig } from './reservekopie'
import { Bladeren, type Bladerstand } from './schermen/Bladeren'
import { InstellingenScherm } from './schermen/InstellingenScherm'
import { PlaatScherm } from './schermen/PlaatScherm'
import { Toevoegen } from './schermen/Toevoegen'

type Scherm = { naam: 'bladeren' | 'toevoegen' | 'instellingen' } | { naam: 'plaat'; id: string }

const TABS = [
  ['bladeren', 'Bladeren'],
  ['toevoegen', 'Toevoegen'],
  ['instellingen', 'Instellingen'],
] as const

export function App({ opslag, database }: { opslag: Opslag; database: Muziekdatabase }) {
  const { collectie, laadfout, acties } = useCollectie(opslag)
  const [scherm, setScherm] = useState<Scherm>({ naam: 'bladeren' })
  const [stand, setStand] = useState<Bladerstand>({ labels: [], volgorde: 'artiest' })
  const [fout, setFout] = useState(false)

  if (laadfout) {
    return (
      <main className="scherm">
        <p className="melding" role="alert">
          Je collectie kan niet worden geopend. Sluit de app en open hem opnieuw.
        </p>
      </main>
    )
  }
  if (!collectie) return null

  function ga(naar: Scherm) {
    setFout(false)
    setScherm(naar)
    window.scrollTo(0, 0)
  }

  /** Voor acties zonder eigen foutmelding. */
  function probeer(actie: Promise<unknown>, daarna?: () => void) {
    setFout(false)
    actie.then(daarna, () => setFout(true))
  }

  const plaat = scherm.naam === 'plaat' ? collectie.platen.find((p) => p.id === scherm.id) : undefined

  return (
    <>
      {fout && (
        <p className="melding" role="alert">
          Opslaan is niet gelukt. Probeer het opnieuw.
        </p>
      )}
      {scherm.naam === 'bladeren' && herinneringNodig(collectie.instellingen, collectie.platen, new Date()) && (
        <div className="herinnering" role="status">
          <span>Tijd voor een reservekopie van je platenkast.</span>
          <button type="button" onClick={() => ga({ naam: 'instellingen' })}>
            Maken
          </button>
          <button type="button" className="stil" onClick={() => probeer(acties.herinnerLater(collectie.instellingen))}>
            Later
          </button>
        </div>
      )}
      {scherm.naam === 'bladeren' && (
        <Bladeren
          collectie={collectie}
          stand={stand}
          onStand={setStand}
          onOpen={(id) => {
            // Bij terugkomst staat dezelfde plaat in beeld, ook als de volgorde intussen anders is.
            setStand((oud) => ({ ...oud, plaatId: id }))
            ga({ naam: 'plaat', id })
          }}
          onDraai={(id) => probeer(acties.draai(id))}
          onDraaiOngedaan={(id) => probeer(acties.verwijderDraaibeurt(id))}
          onToevoegen={() => ga({ naam: 'toevoegen' })}
        />
      )}
      {plaat && (
        <PlaatScherm
          plaat={plaat}
          collectie={collectie}
          onWijzig={acties.wijzig}
          onVerwijder={() => probeer(acties.verwijder(plaat.id), () => ga({ naam: 'bladeren' }))}
          onVerwijderDraaibeurt={(id) => probeer(acties.verwijderDraaibeurt(id))}
          onTerug={() => ga({ naam: 'bladeren' })}
        />
      )}
      {scherm.naam === 'toevoegen' && (
        <Toevoegen
          platen={collectie.platen}
          database={database}
          onOpslaan={async (invoer) => {
            const nieuw = await acties.voegToe(invoer)
            // Zonder filter, anders kan de nieuwe plaat buiten beeld vallen.
            setStand((oud) => ({ ...oud, labels: [], plaatId: nieuw.id }))
            ga({ naam: 'bladeren' })
          }}
        />
      )}
      {scherm.naam === 'instellingen' && (
        <InstellingenScherm collectie={collectie} onKopieGemaakt={acties.kopieGemaakt} onZetTerug={acties.zetTerug} />
      )}
      <nav className="tabs">
        {TABS.map(([naam, tekst]) => (
          <button
            key={naam}
            type="button"
            aria-current={scherm.naam === naam ? 'page' : undefined}
            onClick={() => ga({ naam })}
          >
            {tekst}
          </button>
        ))}
      </nav>
    </>
  )
}
````

`src/main.tsx`:

````tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { staatOpBeginscherm } from './installatie'
import { maakMuziekdatabase } from './muziekdatabase'
import { maakOpslag } from './opslag'
import { Installatiehulp } from './schermen/Installatiehulp'
import './stijl.css'

const wortel = createRoot(document.getElementById('root')!)

if (import.meta.env.DEV || staatOpBeginscherm(window)) {
  // Verkleint de kans dat iOS de collectie opruimt.
  navigator.storage?.persist?.().catch(() => {})
  wortel.render(
    <StrictMode>
      <App opslag={maakOpslag()} database={maakMuziekdatabase()} />
    </StrictMode>,
  )
} else {
  wortel.render(<Installatiehulp />)
}
````

- [ ] **Step 4: Verwijder de proefpagina**

Run: `git rm -q src/Proef.tsx && ! grep -rn Proef src`
Expected: geen uitvoer.

- [ ] **Step 5: Controleer alles**

Run: `npm test && npm run build && npm run e2e`
Expected: 53 tests geslaagd en acht regels met `ok`.

- [ ] **Step 6: Bekijk de schermafbeeldingen in `e2e/schermen/`**

Verwacht: geen afgeknipte tekst, geen overlap, en op `3-bladeren.png` staan hoes, titel en beide knoppen zonder scrollen in beeld.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -F - <<'EOF'
Blader door de collectie en kies een plaat

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WvivzD2dorFiNVyotxJw9W
EOF
```

---

### Task 9: Oplevering op de iPhone

**Files:** geen nieuwe bestanden.

- [ ] **Step 1: Zet de app online**

Run: `git push`
Expected: de workflow "Zet online" slaagt.

- [ ] **Step 2: Laat de gebruiker de app nalopen**

De platen uit de proef staan nog in de app. De nieuwe versie verschijnt nadat de app één keer is geopend, helemaal gesloten en opnieuw geopend.

1. Een plaat zoeken en toevoegen, met een genre en een eigen label.
2. Een plaat zelf invoeren met een foto van de hoes; de foto staat rechtop.
3. Door de hoezen vegen; het bijschrift volgt de hoes.
4. "Deze draai ik" aantikken en weer ongedaan maken.
5. Filteren, "Verras me" en "Lang niet gedraaid" gebruiken.
6. Een reservekopie bewaren via "Bewaar in Bestanden" en die terugzetten.
7. In vliegtuigmodus openen en bladeren.

- [ ] **Step 3: Los gemelde fouten op**

Gebruik superpowers:systematic-debugging. Schrijf per fout eerst een test die hem laat zien.
