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

/** Hele kalenderdagen tussen de datum en nu. */
export function dagenGeleden(datum: string, nu: Date = new Date()): number {
  // Via UTC, zodat een dag van 23 of 25 uur niet meetelt.
  return (Date.parse(kalenderdag(nu)) - Date.parse(datum)) / 86_400_000
}

function periode(dagen: number): string {
  if (dagen >= 335) return `${Math.max(1, Math.floor(dagen / 365))} jaar`
  if (dagen >= 60) return `${Math.round(dagen / 30.4)} maanden`
  if (dagen >= 14) return `${Math.round(dagen / 7)} weken`
  return `${dagen} dagen`
}

export function geleden(datum: string | undefined, nu?: Date): string {
  if (!datum) return 'Nog nooit'
  const dagen = dagenGeleden(datum, nu)
  if (dagen <= 0) return 'Vandaag'
  if (dagen === 1) return 'Gisteren'
  return `${periode(dagen)} geleden`
}

/** Tekst voor de sticker op de hoes, of niets als er niets te melden is. */
export function stickertekst(
  datum: string | undefined,
  toegevoegdOp: string,
  nu: Date = new Date(),
): string | undefined {
  if (!datum) return dagenGeleden(kalenderdag(new Date(toegevoegdOp)), nu) >= 30 ? 'Nog nooit gedraaid' : undefined
  const dagen = dagenGeleden(datum, nu)
  if (dagen <= 0) return 'Draait nu'
  return dagen >= 150 ? `Al ${periode(dagen)} stil` : undefined
}
