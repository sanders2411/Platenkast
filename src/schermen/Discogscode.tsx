import { type FormEvent, useState } from 'react'
import { CodeFout, type Discogs } from '../discogs'

/** Zet zoeken in Discogs aan met een persoonlijke code. */
export function Discogscode({ discogs }: { discogs: Discogs }) {
  const [aan, setAan] = useState(discogs.ingesteld())
  const [code, setCode] = useState('')
  const [bezig, setBezig] = useState(false)
  const [melding, setMelding] = useState<string>()

  async function zetAan(e: FormEvent) {
    e.preventDefault()
    if (!code.trim()) return setMelding('Plak eerst je code in het vak.')
    setBezig(true)
    setMelding(undefined)
    try {
      await discogs.stelIn(code)
      setCode('')
      setAan(true)
    } catch (fout) {
      setMelding(
        fout instanceof CodeFout
          ? 'Discogs accepteert deze code niet. Kopieer hem opnieuw en plak hem in zijn geheel.'
          : 'Discogs is nu niet bereikbaar. Probeer het zo nog eens.',
      )
    }
    setBezig(false)
  }

  return (
    <section className="formulier">
      <h3>Meer platen vinden met Discogs</h3>
      {aan ? (
        <>
          <p role="status">Discogs staat aan. De app zoekt daar als een plaat niet in de gewone lijst staat.</p>
          <button
            type="button"
            className="knop"
            onClick={() => {
              discogs.zetUit()
              setAan(false)
            }}
          >
            Discogs uitzetten
          </button>
        </>
      ) : (
        <form className="formulier" onSubmit={zetAan}>
          <ol>
            <li>Maak een gratis account op discogs.com.</li>
            <li>
              Open{' '}
              <a href="https://www.discogs.com/settings/developers" target="_blank" rel="noreferrer">
                de pagina voor ontwikkelaars
              </a>{' '}
              en maak daar een persoonlijke code (‘token’).
            </li>
            <li>Kopieer de code en plak hem hier.</li>
          </ol>
          <input
            aria-label="Discogs-code"
            placeholder="Discogs-code"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit" className="knop" disabled={bezig}>
            {bezig ? 'Controleren…' : 'Discogs aanzetten'}
          </button>
          <p className="zacht">De code blijft op deze telefoon en komt niet in je reservekopie.</p>
        </form>
      )}
      {melding && (
        <p className="melding" role="alert">
          {melding}
        </p>
      )}
    </section>
  )
}
