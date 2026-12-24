// Loopt de hoofdroutes na in Chromium op iPhone-formaat, op de gebouwde app.
// Vooraf: npm run build. Playwright is in de omgeving geïnstalleerd, niet in het project.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { mkdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { chromium, devices } = require('playwright')

const ADRES = 'http://localhost:4173/'
const MAP = join(__dirname, 'schermen')
const hoes = (naam) => join(__dirname, 'hoezen', `${naam}.jpg`)
const { defaultBrowserType: _, ...IPHONE } = devices['iPhone 13']
const CORS = { 'access-control-allow-origin': '*' }

const ALBUMS = [
  { id: 'costa', title: 'Costa Lenta', jaar: '1974-05-02', artiest: 'Las Palmeras' },
  { id: 'blauw', title: 'Blauw uur', jaar: '1961', artiest: 'Solveig Trio' },
  { id: 'ferry', title: 'Slow Ferry', jaar: '1978', artiest: 'The Velvet Harbor' },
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
    const nummers = ['Eerste nummer', 'Tweede nummer', 'Nog een nummer met een lange titel', 'Slotstuk']
    return json({
      media: [{ tracks: nummers.map((title, i) => ({ number: `${i < 2 ? 'A' : 'B'}${(i % 2) + 1}`, title })) }],
    })
  })
  await context.route('https://coverartarchive.org/**', (route) => {
    const id = new URL(route.request().url()).pathname.split('/')[2]
    return route.fulfill({ body: readFileSync(hoes(id)), contentType: 'image/jpeg', headers: CORS })
  })
  await context.route('https://api.discogs.com/**', (route) => {
    const verzoek = route.request()
    const headers = { ...CORS, 'access-control-allow-headers': 'authorization' }
    if (verzoek.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (verzoek.headers().authorization !== 'Discogs token=goede-code')
      return route.fulfill({ status: 401, json: { message: 'Invalid consumer token.' }, headers })
    if (verzoek.url().includes('/releases/'))
      return route.fulfill({
        headers,
        json: {
          title: 'Halte',
          artists: [{ name: 'Nachtbus 44', join: '' }],
          styles: ['Punk'],
          tracklist: [{ type_: 'track', position: 'A1', title: 'Laatste rit' }],
        },
      })
    const treffer = {
      id: 7,
      master_id: 0,
      title: 'Nachtbus 44 - Halte',
      year: '1983',
      thumb: 'https://i.discogs.com/h.jpg',
    }
    return route.fulfill({ headers, json: { results: [treffer] } })
  })
  await context.route('https://i.discogs.com/**', (route) =>
    route.fulfill({ body: readFileSync(hoes('halte')), contentType: 'image/jpeg' }),
  )
}

async function wachtOpServer() {
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(ADRES).then(
        (r) => r.ok,
        () => false,
      )
    )
      return
    await new Promise((klaar) => setTimeout(klaar, 100))
  }
  throw new Error('De server start niet.')
}

/** Reservekopie met drie platen, in dezelfde vorm als de app hem maakt. */
function beginkopie() {
  return Buffer.from(
    JSON.stringify({
      app: 'platenkast',
      versie: 1,
      gemaaktOp: '2026-12-01T00:00:00.000Z',
      draaibeurten: [],
      platen: ALBUMS.map(({ id, title, jaar, artiest }) => ({
        id,
        artiest,
        titel: title,
        jaar: Number(jaar.slice(0, 4)),
        nummers: [{ positie: 'A1', titel: 'Eerste nummer' }],
        labels: [],
        toegevoegdOp: '2026-12-01T00:00:00.000Z',
        hoes: { type: 'image/jpeg', base64: readFileSync(hoes(id)).toString('base64') },
      })),
    }),
  )
}

/** Een lege app zoals op het beginscherm, met handgrepen voor de test. */
async function openApp(browser) {
  const context = await browser.newContext(IPHONE)
  await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await nepMuziekdatabase(context)
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const fouten = []
  page.on('pageerror', (fout) => fouten.push(String(fout)))
  page.on('console', (regel) => regel.type() === 'error' && fouten.push(regel.text()))
  const knop = (name) => page.getByRole('button', { name, exact: true })
  const kop = (name) => page.getByRole('heading', { level: 1, name, exact: true }).waitFor()
  const foto = (naam) => page.screenshot({ path: join(MAP, `${naam}.png`) })
  const rust = () => page.waitForTimeout(900)
  const bak = page.locator('.bak')
  const veegNaar = (plek) => bak.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth }), plek)
  const veld = () => page.evaluate(() => document.body.style.getPropertyValue('--veld'))

  await page.goto(ADRES)
  await kop('Nog leeg')
  return { context, page, fouten, knop, kop, foto, rust, bak, veegNaar, veld }
}

async function installatie(browser) {
  const safari = await browser.newPage(IPHONE)
  await safari.goto(ADRES)
  await safari.getByText('Zet op beginscherm').waitFor()
  assert.equal(await safari.getByRole('button').count(), 0)
  await safari.screenshot({ path: join(MAP, '1-installatie.png') })
  console.log('ok  buiten het beginscherm alleen installatiehulp')
}

async function bladeren(browser) {
  const { page, fouten, knop, kop, foto, rust, bak, veegNaar, veld } = await openApp(browser)
  await foto('2-leeg')
  await knop('Eerste plaat toevoegen').click()
  for (const [zoek, titel, label] of [
    ['costa', 'Costa Lenta', 'rustig'],
    ['blauw', 'Blauw uur', 'zondagochtend'],
  ]) {
    await page.getByLabel('Artiest of album').fill(zoek)
    await knop('Zoeken').click()
    await page.getByRole('button', { name: titel }).click()
    await page.getByLabel('Nieuw label').fill(label)
    await page.getByLabel('Nieuw label').press('Enter')
    await foto(`3-formulier-${zoek}`)
    await knop('Opslaan').click()
    await kop(titel)
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await knop('Plaat toevoegen').click()
  }
  await knop('Zelf invoeren').click()
  await page.getByLabel('Artiest', { exact: true }).fill('The Velvet Harbor')
  await page.getByLabel('Titel', { exact: true }).fill('Slow Ferry')
  await page.locator('input[type=file]').setInputFiles(hoes('ferry'))
  await page
    .getByRole('dialog')
    .getByAltText(/Hoes van Slow Ferry/)
    .waitFor()
  await knop('Nummers ophalen').click()
  await page.getByLabel('Titel van nummer 4').waitFor()
  assert.equal(await page.getByLabel('Titel van nummer 1').inputValue(), 'Eerste nummer')
  await knop('Opslaan').click()
  await kop('Slow Ferry')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  console.log('ok  toevoegen via zoeken en met de hand')

  // Op artiest: Las Palmeras, Solveig Trio, The Velvet Harbor.
  const kleur = await veld()
  await veegNaar(0)
  await kop('Costa Lenta')
  assert.notEqual(await veld(), kleur)
  await veegNaar(1)
  await kop('Blauw uur')
  await rust()
  await foto('4-bak')
  await bak.focus()
  await page.keyboard.press('ArrowRight')
  await kop('Slow Ferry')
  await rust()
  console.log('ok  vegen, pijltjes en meekleuren')

  await veegNaar(1)
  await kop('Blauw uur')
  await rust()
  await knop('Draai de hoes van Blauw uur om').click()
  await rust()
  await foto('5-achterkant')
  await page.locator('.vooraan').getByRole('button', { name: 'Draai terug' }).click()
  await knop('Deze draai ik').click()
  await page.getByText('Draait nu').waitFor()
  await kop('Blauw uur')
  await rust()
  await foto('6-draait')
  await knop('Toch niet gedraaid').click()
  await page.getByText('Nog nooit', { exact: true }).waitFor()
  await knop('Deze draai ik').click()
  await knop('Toch niet gedraaid').waitFor()
  await knop('Lang niet gedraaid').click()
  await kop('Costa Lenta')
  await veegNaar(2)
  await kop('Blauw uur')
  console.log('ok  omdraaien, draaien, ongedaan maken en lang niet gedraaid')

  await knop('Verras me').click()
  await page.waitForFunction(() => document.querySelector('.titel').textContent !== 'Blauw uur')
  await rust()
  await rust()
  await knop('Rustig').click()
  await kop('Costa Lenta')
  assert.equal(await knop('Verras me').isDisabled(), true)
  await knop('Zondagochtend').click()
  await knop('Filter wissen').click()
  await knop('Alles').click()
  await kop('Costa Lenta')
  console.log('ok  verras me en filteren')

  await knop('Alle hoezen').click()
  await rust()
  await foto('7-muur')
  await knop('Toon Slow Ferry van The Velvet Harbor').click()
  await kop('Slow Ferry')
  await veegNaar(1)
  await kop('Blauw uur')
  console.log('ok  muur en terug')

  await rust()
  await knop('Draai de hoes van Blauw uur om').click()
  await rust()
  await page.locator('.vooraan').getByRole('button', { name: 'Meer' }).click()
  await page.getByRole('button', { name: /Verwijder draaibeurt/ }).waitFor()
  await rust()
  await foto('8-details')
  await knop('Aanpassen').click()
  await page.getByLabel('Jaar').fill('1962')
  await knop('Opslaan').click()
  await page.getByText('Solveig Trio · 1962').waitFor()
  await knop('Sluit').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByText('Solveig Trio, 1962').waitFor()
  console.log('ok  details bekijken en aanpassen')
  assert.deepEqual(fouten, [])
}

async function beheer(browser) {
  const { context, page, fouten, knop, kop, foto, rust } = await openApp(browser)
  const bestand = page.locator('input[type=file]')

  await knop('Reservekopie terugzetten').click()
  await bestand.setInputFiles({ name: 'begin.json', mimeType: 'application/json', buffer: beginkopie() })
  await knop('Vervang mijn collectie').click()
  await page.getByText('Je hebt 3 platen').waitFor()
  await knop('Sluit').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await kop('Costa Lenta')

  await knop('Alle hoezen').click()
  await knop('Instellingen').click()
  const [download] = await Promise.all([page.waitForEvent('download'), knop('Reservekopie maken').click()])
  const kopie = readFileSync(await download.path())
  await page.getByText('Reservekopie gemaakt.').waitFor()
  await rust()
  await foto('9-instellingen')
  await knop('Sluit').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  for (const naam of [
    'Blauw uur van Solveig Trio',
    'Costa Lenta van Las Palmeras',
    'Slow Ferry van The Velvet Harbor',
  ]) {
    await knop(`Toon ${naam}`).click()
    const [titel] = naam.split(' van ')
    await kop(titel)
    await rust()
    await knop(`Draai de hoes van ${titel} om`).click()
    await rust()
    await page.locator('.vooraan').getByRole('button', { name: 'Meer' }).click()
    await knop('Verwijderen').click()
    await knop('Ja, verwijderen').click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    if (titel !== 'Slow Ferry') await knop('Alle hoezen').click()
  }
  await kop('Nog leeg')
  await knop('Reservekopie terugzetten').click()
  await bestand.setInputFiles({ name: 'fout.json', mimeType: 'application/json', buffer: Buffer.from('hallo') })
  await page.getByText('geen geldige reservekopie').waitFor()
  await bestand.setInputFiles({ name: 'kopie.json', mimeType: 'application/json', buffer: kopie })
  await knop('Vervang mijn collectie').click()
  await page.getByText('Je hebt 3 platen').waitFor()
  console.log('ok  verwijderen, reservekopie maken en terugzetten')

  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await kop('Costa Lenta')
  const breedte = await page
    .getByRole('button', { name: 'Draai de hoes van Costa Lenta om' })
    .locator('img')
    .evaluate(async (img) => {
      await img.decode()
      return img.naturalWidth
    })
  assert.equal(breedte, 500)
  assert.equal(await page.evaluate(() => document.fonts.check('900 64px "Anybody Variable"')), true)
  console.log('ok  offline openen met hoezen en lettertype')
  assert.deepEqual(fouten, [])
}

async function discogs(browser) {
  const { page, fouten, knop, kop, foto, rust } = await openApp(browser)
  await knop('Reservekopie terugzetten').click()
  await page.getByLabel('Discogs-code').fill('foute-code')
  await knop('Discogs aanzetten').click()
  await page.getByText('Discogs accepteert deze code niet').waitFor()
  await rust()
  await page.getByRole('alert').scrollIntoViewIfNeeded()
  await foto('10-discogs-instellen')
  await page.getByLabel('Discogs-code').fill('goede-code')
  await knop('Discogs aanzetten').click()
  await page.getByText('Discogs staat aan').waitFor()
  await knop('Sluit').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  await knop('Eerste plaat toevoegen').click()
  await page.getByLabel('Artiest of album').fill('nachtbus')
  await knop('Zoeken').click()
  await page.getByText('Gevonden in Discogs').waitFor()
  await rust()
  await foto('11-discogs-zoeken')
  await page.getByRole('button', { name: /Halte/ }).click()
  await page.getByText('Maak hieronder zelf een foto').waitFor()
  assert.equal(await page.getByLabel('Titel van nummer 1').inputValue(), 'Laatste rit')
  await rust()
  await foto('12-discogs-formulier')
  await knop('Opslaan').click()
  await kop('Halte')
  console.log('ok  Discogs instellen, zoeken en toevoegen')
  // De geweigerde code geeft in de browser ook zelf een regel.
  assert.deepEqual(
    fouten.filter((fout) => !fout.includes('401')),
    [],
  )
}

async function main() {
  mkdirSync(MAP, { recursive: true })
  const vite = join(__dirname, '../node_modules/vite/bin/vite.js')
  const server = spawn(process.execPath, [vite, 'preview', '--port', '4173', '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  const browser = await chromium.launch()
  try {
    await wachtOpServer()
    // De delen staan los van elkaar en lopen tegelijk, elk met een eigen opslag.
    const uitslagen = await Promise.allSettled([
      installatie(browser),
      bladeren(browser),
      beheer(browser),
      discogs(browser),
    ])
    const mislukt = uitslagen.filter((uitslag) => uitslag.status === 'rejected').map((uitslag) => uitslag.reason)
    if (mislukt.length) throw new AggregateError(mislukt, `${mislukt.length} van de 4 delen mislukt`)
  } finally {
    await browser.close()
    server.kill()
  }
}

main().catch((fout) => {
  console.error(fout)
  process.exit(1)
})
