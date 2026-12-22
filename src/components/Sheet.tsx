import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { fuocoTitolo } from '../fuoco'
import { Icona } from './Icone'

interface Props {
  aperto: boolean
  titolo: string
  onClose: () => void
  children: ReactNode
  /** Pulsanti sempre visibili in fondo. Per inviare un form nel corpo: <button form="id-del-form">. */
  piede?: ReactNode
}

/** Foglio dal basso (telefono) o finestra centrata (PC). Il focus va all'elemento con `data-autofocus`, altrimenti al titolo. */
export function Sheet(p: Props) {
  return p.aperto ? <Foglio {...p} /> : null
}

function Foglio({ titolo, onClose, children, piede }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const premutoFuori = useRef(false)
  const id = useId()
  // <dialog> modale: focus confinato, Esc, Indietro di Android e ritorno del focus a chi l'ha aperto li gestisce il browser
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    ;(d.querySelector<HTMLElement>('[data-autofocus]') ?? d.querySelector('h2'))?.focus()
    return () => {
      d.close()
      if (document.activeElement === document.body) fuocoTitolo() // chi l'ha aperto non c'è più (es. riga eliminata)
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="foglio"
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // anche <input type="file"> manda "cancel"
        e.preventDefault()
        onClose()
      }}
      onClose={(e) => e.target === e.currentTarget && !e.currentTarget.open && onClose()}
      // chiude solo se il tocco inizia E finisce fuori: selezionare un testo trascinando non chiude
      onPointerDown={(e) => (premutoFuori.current = e.target === e.currentTarget)}
      onClick={(e) => premutoFuori.current && e.target === e.currentTarget && onClose()}
    >
      <header className="foglio-testa">
        <h2 id={id} tabIndex={-1}>{titolo}</h2>
        <button type="button" className="icona" aria-label="Chiudi" onClick={onClose}><Icona nome="chiudi" /></button>
      </header>
      <div className="foglio-corpo">{children}</div>
      {piede && <footer className="foglio-piede">{piede}</footer>}
    </dialog>
  )
}
