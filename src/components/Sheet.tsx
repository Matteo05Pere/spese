import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { fuocoTitolo } from '../fuoco'
import { foglioAperto } from '../stato'
import { Icona } from './Icone'

interface Props {
  aperto: boolean
  titolo: string
  onClose: () => void
  children: ReactNode
  /** Pulsanti sempre visibili in fondo. Per inviare un form nel corpo: <button form="id-del-form">. */
  piede?: ReactNode
  /** Ci sono modifiche non salvate: prima di chiudere (✕, Esc, tocco fuori, Indietro) chiede conferma. */
  sporco?: boolean
}

/** Foglio dal basso (telefono) o finestra centrata (PC). Il focus va all'elemento con `data-autofocus`, altrimenti al titolo. */
export function Sheet(p: Props) {
  return p.aperto ? <Foglio {...p} /> : null
}

function Foglio({ titolo, onClose, children, piede, sporco }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const premutoFuori = useRef(false)
  const id = useId()
  const [chiede, setChiede] = useState(false)
  const continua = useRef<HTMLButtonElement>(null)
  const ultimo = useRef<HTMLElement | null>(null) // ultimo campo usato: toccando fuori il focus lo ha già perso
  const chiudi = () => {
    if (sporco) setChiede(true)
    else onClose()
  }
  const riprendi = () => {
    flushSync(() => setChiede(false)) // il corpo deve tornare attivo prima di ridargli il focus
    ultimo.current?.focus()
  }
  useEffect(() => { if (chiede) continua.current?.focus() }, [chiede])
  useLayoutEffect(() => {
    foglioAperto.trattieni = () => !!sporco && (chiudi(), true)
    return () => { foglioAperto.trattieni = () => false }
  })
  // <dialog> modale: focus confinato, Esc, Indietro di Android e ritorno del focus a chi l'ha aperto li gestisce il browser
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    ;(d.querySelector<HTMLElement>('[data-autofocus]') ?? d.querySelector('h2'))?.focus()
    return () => d.close()
  }, [])
  // a DOM già aggiornato: se chi l'ha aperto è sparito (es. riga eliminata, anche nello stesso momento) il focus è rimasto sul body
  useEffect(() => () => {
    if (document.activeElement === document.body) fuocoTitolo()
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
        if (chiede) riprendi()
        else chiudi()
      }}
      onClose={(e) => {
        const d = e.currentTarget
        if (e.target !== d || d.open) return
        if (!sporco || !d.isConnected) return onClose()
        d.showModal() // Chrome può chiudere senza passare da onCancel: si riapre e si chiede
        chiudi()
      }}
      // chiude solo se il tocco inizia E finisce fuori: selezionare un testo trascinando non chiude
      onPointerDown={(e) => (premutoFuori.current = e.target === e.currentTarget)}
      onClick={(e) => premutoFuori.current && e.target === e.currentTarget && chiudi()}
    >
      <header className="foglio-testa">
        <h2 id={id} tabIndex={-1}>{titolo}</h2>
        <button type="button" className="icona" aria-label="Chiudi" onClick={chiudi}><Icona nome="chiudi" /></button>
      </header>
      <div className="foglio-corpo" inert={chiede} onFocus={(e) => (ultimo.current = e.target)}>{children}</div>
      {chiede ? (
        <footer className="foglio-piede">
          <p role="alert">Scartare le modifiche?</p>
          <button ref={continua} type="button" className="sec" onClick={riprendi}>Continua a scrivere</button>
          <button type="button" className="foglio-scarta" onClick={onClose}>Scarta</button>
        </footer>
      ) : piede && <footer className="foglio-piede">{piede}</footer>}
    </dialog>
  )
}
