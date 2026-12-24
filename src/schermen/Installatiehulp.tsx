import { Welkom } from './Welkom'

export function Installatiehulp() {
  return (
    <div className="app">
      <Welkom titel="Platenkast">
        <ol>
          <li>Tik in Safari op de deelknop. Zie je die niet, tik dan eerst op de drie puntjes.</li>
          <li>Kies ‘Zet op beginscherm’ en tik op ‘Voeg toe’.</li>
          <li>Open Platenkast voortaan met het nieuwe icoon.</li>
        </ol>
        <p>Op je beginscherm heeft de app een eigen opslag. Daarom voeg je pas platen toe als je hem daar opent.</p>
      </Welkom>
    </div>
  )
}
