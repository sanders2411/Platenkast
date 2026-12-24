import type { ReactNode } from 'react'
import { Titel } from './Titel'

/** Affiche met een grote plaat, voor het lege begin en de installatiehulp. */
export function Welkom({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="welkom">
      <div className="welkomschijf" aria-hidden="true">
        <i />
      </div>
      <div className="welkomtekst">
        <div>
          <Titel>{titel}</Titel>
        </div>
        {children}
      </div>
    </main>
  )
}
