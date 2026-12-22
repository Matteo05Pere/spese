import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { fuocoTitolo } from '../fuoco'

export interface Avviso {
  testo: string
  azione?: { etichetta: string; onClick: () => void }
  durata?: number // ms, 6000 se manca
  fuoco?: boolean // porta il focus sull'azione: finché resta lì l'avviso non scade
}

const Ctx = createContext<(a: Avviso) => void>(null as never)
/** const { mostra } = useToast() — mostra({ testo: 'Eliminata', azione: { etichetta: 'Annulla', onClick } }) */
export const useToast = () => ({ mostra: useContext(Ctx) })

const MAX = 2

export function ToastProvider({ children }: { children: ReactNode }) {
  const [avvisi, setAvvisi] = useState<(Avviso & { id: number })[]>([])
  const prossimo = useRef(0)
  const mostra = useCallback((a: Avviso) => {
    const id = prossimo.current++
    setAvvisi((l) => [...l, { ...a, id }].slice(-MAX))
  }, [])
  const togli = useCallback((id: number) => setAvvisi((l) => l.filter((a) => a.id !== id)), [])
  return (
    <Ctx.Provider value={mostra}>
      {children}
      {/* sempre presente, anche vuota: altrimenti molti lettori di schermo non annunciano il testo */}
      <div className="toast-zona" role="status" aria-live="polite" aria-atomic="false">
        {avvisi.map((a) => <Toast key={a.id} avviso={a} togli={() => togli(a.id)} />)}
      </div>
    </Ctx.Provider>
  )
}

function Toast({ avviso: { testo, azione, durata = 6000, fuoco }, togli }: { avviso: Avviso; togli: () => void }) {
  // il tempo si ferma con il puntatore sopra o il focus dentro
  const [sopra, setSopra] = useState(false)
  const [dentro, setDentro] = useState(false)
  const fermo = sopra || dentro
  const pulsante = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (fuoco) pulsante.current?.focus({ preventScroll: true }) }, [fuoco])
  const fine = useRef(togli)
  fine.current = togli
  useEffect(() => {
    if (fermo) return
    const t = setTimeout(() => fine.current(), durata)
    return () => clearTimeout(t)
  }, [fermo, durata])
  return (
    <div
      className="toast"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setSopra(true)}
      onPointerLeave={() => setSopra(false)}
      onFocus={() => setDentro(true)}
      onBlur={() => setDentro(false)}
      onKeyDown={(e) => e.key === 'Escape' && (fuocoTitolo(), togli())}
    >
      <span>{testo}</span>
      {azione && <button ref={pulsante} type="button" onClick={() => (fuocoTitolo(), togli(), azione.onClick())}>{azione.etichetta}</button>}
    </div>
  )
}
