import { useRef } from 'react'
import { oggi } from '../date'
import { dataBreve, euro } from '../format'
import { parseRapido } from '../parse'
import { useStato } from '../stato'
import { uid, useStore } from '../store'
import { TIPO_LABEL } from '../types'
import { useToast } from './Toast'

/** Inserimento rapido. `base` = data usata se il testo non ne contiene una. */
export function Rapido({ base }: { base: string }) {
  const { dati, salva } = useStore()
  const { bozza: v, setBozza: setV } = useStato()
  const { mostra } = useToast()
  const invio = useRef(false)
  const b = v.trim() ? parseRapido(v, dati.impostazioni, oggi(), base) : null
  const invia = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!b || invio.current) return
    invio.current = true
    const ok = await salva({ id: uid(), ...b })
    invio.current = false
    if (!ok) return
    setV('')
    mostra({ testo: `Aggiunto: ${b.nota || b.categoria} ${euro(b.importo)} · ${dataBreve(b.data)}` })
  }
  return (
    <form className="card" onSubmit={invia}>
      <label>Inserimento rapido
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="1,5 caffè · 30 benzina carta · +100 lavoro" autoComplete="off" />
      </label>
      <p className="anteprima" aria-live="polite">
        {!v.trim() ? '' : b ? `${dataBreve(b.data)} · ${TIPO_LABEL[b.tipo]} ${euro(b.importo)} · ${b.metodo} · ${b.categoria}${b.nota ? ` · ${b.nota}` : ''}` : 'Serve un importo valido (es. 1,5 caffè)'}
      </p>
      <button type="submit" disabled={!b}>Aggiungi</button>
    </form>
  )
}
