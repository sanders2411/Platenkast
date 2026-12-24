import { type ReactNode, useEffect, useRef } from 'react'

interface Props {
  titel: string
  onSluit(): void
  children: ReactNode
}

/** Een blad dat van onderen over het scherm schuift. */
export function Blad({ titel, onSluit, children }: Props) {
  const dialoog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialoog.current!
    element.showModal()
    return () => element.close()
  }, [])

  function sluit() {
    dialoog.current!.classList.add('dicht')
    setTimeout(onSluit, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220)
  }

  return (
    <dialog
      ref={dialoog}
      className="blad"
      aria-label={titel}
      onCancel={(e) => {
        // Ook het annuleren van een bestandskeuze komt hier langs.
        if (e.target !== dialoog.current) return
        e.preventDefault()
        sluit()
      }}
    >
      <header>
        <h2>{titel}</h2>
        <button type="button" className="stil" onClick={sluit}>
          Sluit
        </button>
      </header>
      <div className="bladinhoud">{children}</div>
    </dialog>
  )
}
