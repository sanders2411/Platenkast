import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { maakDiscogs } from './discogs'
import { staatOpBeginscherm } from './installatie'
import { maakMuziekdatabase } from './muziekdatabase'
import { maakOpslag } from './opslag'
import { Installatiehulp } from './schermen/Installatiehulp'
import '@fontsource-variable/anybody/standard.css'
import '@fontsource-variable/familjen-grotesk/index.css'
import './stijl.css'

const wortel = createRoot(document.getElementById('root')!)

if (import.meta.env.DEV || staatOpBeginscherm(window)) {
  // Verkleint de kans dat iOS de collectie opruimt.
  navigator.storage?.persist?.().catch(() => {})
  wortel.render(
    <StrictMode>
      <App opslag={maakOpslag()} database={maakMuziekdatabase()} discogs={maakDiscogs()} />
    </StrictMode>,
  )
} else {
  wortel.render(<Installatiehulp />)
}
