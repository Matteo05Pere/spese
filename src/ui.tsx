import { useRef, useState } from 'react'
import { euro, aCentesimi } from './money'
import { parseRapido } from './parse'
import { uid, useStore } from './store'
import { TIPI, TIPO_LABEL, type Movimento, type Tipo } from './types'
import type { Totali } from './calc'
import { oggi } from './date'

export function RiquadroTotali({ t, titolo }: { t: Totali; titolo?: string }) {
  return (
    <section className="card">
      {titolo && <h3>{titolo}</h3>}
      <div className="tot">
        <span>Entrate <b className="in">{euro(t.entrate)}</b></span>
        <span>Uscite <b className="out">{euro(t.uscite)}</b></span>
        <span>Saldo <b>{euro(t.saldo)}</b></span>
      </div>
      <div className="sub">
        {Object.entries(t.perMetodo).map(([m, v]) => (
          <span key={m}>{m}: +{euro(v.entrate)} / −{euro(v.uscite)}</span>
        ))}
        {t.investimenti > 0 && <span>Investimenti: {euro(t.investimenti)}</span>}
        {t.daDare > 0 && <span>Da dare: {euro(t.daDare)}</span>}
      </div>
    </section>
  )
}

export function MovForm({ iniziale, onDone }: { iniziale: Partial<Movimento>; onDone: () => void }) {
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
    const ok = await salva({ id: iniziale.id ?? uid(), data: f.data, importo, tipo: f.tipo, metodo: f.metodo, categoria: f.categoria, nota: f.nota.trim() })
    invio.current = false
    if (ok) onDone()
    else setErr('Salvataggio non riuscito, riprova')
  }
  return (
    <form className="card form" onSubmit={invia}>
      <label>Data<input type="date" value={f.data} onChange={set('data')} required /></label>
      <label>Importo (€)<input inputMode="decimal" value={f.importo} onChange={set('importo')} placeholder="0,00" /></label>
      <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{TIPI.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></label>
      <label>Metodo<select value={f.metodo} onChange={set('metodo')}>{[...new Set([...metodi, f.metodo])].map((m) => <option key={m}>{m}</option>)}</select></label>
      <label>Categoria<select value={f.categoria} onChange={set('categoria')}>{[...new Set([...categorie.map((c) => c.nome), f.categoria])].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Nota<input value={f.nota} onChange={set('nota')} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button type="submit">Salva</button><button type="button" className="sec" onClick={onDone}>Annulla</button></div>
    </form>
  )
}

export function Rapido({ base }: { base: string }) {
  const { dati, salva } = useStore()
  const [v, setV] = useState('')
  const invio = useRef(false)
  const b = v.trim() ? parseRapido(v, dati.impostazioni, oggi(), base) : null
  const invia = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!b || invio.current) return
    invio.current = true
    const ok = await salva({ id: uid(), ...b })
    invio.current = false
    if (ok) setV('')
  }
  return (
    <form className="card" onSubmit={invia}>
      <label>Inserimento rapido
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="1,5 caffè · 30 benzina carta · +100 lavoro" autoComplete="off" />
      </label>
      {v.trim() && (
        <p className="anteprima" aria-live="polite">
          {b ? `${b.data} · ${TIPO_LABEL[b.tipo]} ${euro(b.importo)} · ${b.metodo} · ${b.categoria}${b.nota ? ` · ${b.nota}` : ''}` : 'Serve un importo valido (es. 1,5 caffè)'}
        </p>
      )}
      <button type="submit" disabled={!b}>Aggiungi</button>
    </form>
  )
}

export function ListaMov({ movs, mostraData }: { movs: Movimento[]; mostraData?: boolean }) {
  const { elimina } = useStore()
  const [edit, setEdit] = useState<string | null>(null)
  if (!movs.length) return <p className="vuoto">Nessun movimento.</p>
  return (
    <ul className="lista">
      {movs.map((m) =>
        edit === m.id ? (
          <li key={m.id}><MovForm iniziale={m} onDone={() => setEdit(null)} /></li>
        ) : (
          <li key={m.id}>
            <div>
              <div>{m.nota || m.categoria}</div>
              <small>{mostraData && `${m.data} · `}{m.categoria} · {m.metodo}{m.tipo !== 'uscita' && m.tipo !== 'entrata' ? ` · ${TIPO_LABEL[m.tipo]}` : ''}</small>
            </div>
            <b className={m.tipo === 'entrata' ? 'in' : m.tipo === 'uscita' ? 'out' : ''}>{m.tipo === 'entrata' ? '+' : m.tipo === 'uscita' ? '−' : ''}{euro(m.importo)}</b>
            <button className="icona" aria-label="Modifica" onClick={() => setEdit(m.id)}>✎</button>
            <button className="icona" aria-label="Elimina" onClick={() => confirm(`Eliminare "${m.nota || m.categoria}" (${euro(m.importo)})?`) && elimina(m.id)}>✕</button>
          </li>
        ),
      )}
    </ul>
  )
}

export function Barre({ righe }: { righe: { label: string; valori: { v: number; cls: string }[]; testo: string }[] }) {
  const max = Math.max(1, ...righe.flatMap((r) => r.valori.map((x) => Math.abs(x.v))))
  if (!righe.length) return <p className="vuoto">Nessun dato.</p>
  return (
    <ul className="barre">
      {righe.map((r) => (
        <li key={r.label}>
          <span className="lab">{r.label}</span>
          <span className="bb">{r.valori.map((x, i) => <i key={i} className={x.cls} style={{ width: `${(Math.abs(x.v) / max) * 100}%`, minWidth: x.v ? 2 : 0 }} />)}</span>
          <span className="val">{r.testo}</span>
        </li>
      ))}
    </ul>
  )
}
