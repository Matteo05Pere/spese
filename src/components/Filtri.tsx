import type { Filtro } from '../calc'
import { useStore } from '../store'
import { TIPI, TIPO_LABEL } from '../types'

export function Filtri({ filtro: f, onCambia }: { filtro: Filtro; onCambia: (f: Filtro) => void }) {
  const { metodi, categorie } = useStore().dati.impostazioni
  const set = (k: keyof Filtro) => (e: { target: { value: string } }) => onCambia({ ...f, [k]: e.target.value })
  return (
    <>
      <form className="card form" onSubmit={(e) => e.preventDefault()}>
        <label>Dal<input type="date" value={f.da ?? ''} onChange={set('da')} /></label>
        <label>Al<input type="date" value={f.a ?? ''} onChange={set('a')} /></label>
        <label>Categoria<select value={f.categoria ?? ''} onChange={set('categoria')}><option value="">Tutte</option>{categorie.map((c) => <option key={c.nome}>{c.nome}</option>)}</select></label>
        <label>Metodo<select value={f.metodo ?? ''} onChange={set('metodo')}><option value="">Tutti</option>{metodi.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Tipo<select value={f.tipo ?? ''} onChange={set('tipo')}><option value="">Tutti</option>{TIPI.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></label>
        <label>Cerca<input type="search" value={f.testo ?? ''} onChange={set('testo')} placeholder="testo o categoria" /></label>
        <button type="button" className="sec" onClick={() => onCambia({})}>Azzera filtri</button>
      </form>
      {f.da && f.a && f.da > f.a && <p className="err" role="alert">Intervallo non valido: "Dal" è dopo "Al".</p>}
    </>
  )
}
