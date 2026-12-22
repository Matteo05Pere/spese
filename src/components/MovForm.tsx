import { useRef, useState } from 'react'
import { oggi } from '../date'
import { aCentesimi } from '../money'
import { uid, useStore } from '../store'
import { TIPI, TIPO_LABEL, type Movimento, type Tipo } from '../types'

/** Id del form: il pulsante Salva sta nel piede del foglio e lo richiama con form={ID_FORM}. */
export const ID_FORM = 'mov-form'

/** onFatto riceve il movimento già salvato. */
export function MovForm({ iniziale, onFatto }: { iniziale: Partial<Movimento>; onFatto: (m: Movimento) => void }) {
  const { dati, salva } = useStore()
  const { metodi, categorie } = dati.impostazioni
  const [f, setF] = useState({
    data: iniziale.data ?? oggi(),
    importo: iniziale.importo ? (iniziale.importo / 100).toFixed(2).replace('.', ',') : '',
    tipo: iniziale.tipo ?? ('uscita' as Tipo),
    metodo: iniziale.metodo ?? metodi[0] ?? '',
    categoria: iniziale.categoria ?? 'Altro',
    nota: iniziale.nota ?? '',
  })
  const [err, setErr] = useState('')
  const invio = useRef(false) // un solo salvataggio alla volta: il doppio invio non duplica il movimento
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const invia = async (e: React.FormEvent) => {
    e.preventDefault()
    const importo = aCentesimi(f.importo)
    if (!importo) return setErr('Importo non valido (es. 12,50)')
    if (!f.data) return setErr('Data mancante')
    if (invio.current) return
    invio.current = true
    const m: Movimento = { ...iniziale, id: iniziale.id ?? uid(), data: f.data, importo, tipo: f.tipo, metodo: f.metodo, categoria: f.categoria, nota: f.nota.trim() }
    const ok = await salva(m)
    invio.current = false
    if (ok) onFatto(m)
    else setErr('Salvataggio non riuscito, riprova')
  }
  return (
    <form id={ID_FORM} className="form" onSubmit={invia}>
      <label>Data<input type="date" value={f.data} onChange={set('data')} required /></label>
      <label>Importo (€)<input data-autofocus inputMode="decimal" value={f.importo} onChange={set('importo')} placeholder="0,00" aria-invalid={err.startsWith('Importo') || undefined} aria-describedby={err ? 'err-mov' : undefined} /></label>
      <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{TIPI.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></label>
      <label>Metodo<select value={f.metodo} onChange={set('metodo')}>{[...new Set([...metodi, f.metodo])].map((m) => <option key={m}>{m}</option>)}</select></label>
      <label>Categoria<select value={f.categoria} onChange={set('categoria')}>{[...new Set([...categorie.map((c) => c.nome), f.categoria])].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Nota<input value={f.nota} onChange={set('nota')} /></label>
      {err && <p id="err-mov" className="err" role="alert">{err}</p>}
    </form>
  )
}
