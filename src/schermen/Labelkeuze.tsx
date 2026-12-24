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
