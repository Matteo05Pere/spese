import { useId, type ReactNode } from 'react'
import { intervallo, type TipoPeriodo } from '../analisi'
import { categorieDi, type Filtro } from '../calc'
import { MESI, oggi } from '../date'
import { dataBreve } from '../format'
import { IconaCategoria } from './IconaCategoria'
import { useStore } from '../store'
import { TIPI, TIPO_LABEL, type Tipo } from '../types'

type Limiti = Pick<Filtro, 'da' | 'a'>
type Rapido = 'oggi' | Exclude<TipoPeriodo, 'personalizzato'>
export const PERIODI: [Rapido, string][] = [
  ['oggi', 'Oggi'],
  ['settimana', 'Questa settimana'],
  ['mese', 'Questo mese'],
  ['mese-scorso', 'Mese scorso'],
  ['ultimi-30', 'Ultimi 30 giorni'],
  ['anno', 'Quest’anno'],
  ['tutto', 'Tutto'],
]

/** Dal/Al di un periodo rapido. `mese` serve solo per un mese diverso da quello in corso. */
export function datePeriodo(p: Rapido, o: string, mese = o.slice(0, 7)): Limiti {
  if (p === 'oggi') return { da: o, a: o }
  if (p === 'tutto') return { da: undefined, a: undefined } // nessun limite: comprende anche le date future
  return intervallo({ tipo: p, mese, anno: +o.slice(0, 4), da: '', a: '' }, o, [])
}

const stesse = (x: Limiti, y: Limiti) => (x.da || '') === (y.da || '') && (x.a || '') === (y.a || '')
/** Il periodo rapido che corrisponde a Dal/Al, se c'è. */
export const periodoAttivo = (f: Filtro, o: string) => PERIODI.find(([p]) => stesse(f, datePeriodo(p, o)))?.[0]
/** YYYY-MM se Dal/Al sono un mese intero, altrimenti ''. */
export const meseAttivo = (f: Filtro, o: string) => {
  const m = f.da?.slice(0, 7) ?? ''
  return m && stesse(f, datePeriodo('mese', o, m)) ? m : ''
}
const nomeMese = (m: string) => `${MESI[+m.slice(5) - 1]} ${m.slice(0, 4)}`

export function etichettaPeriodo(f: Filtro, o: string): string {
  const p = periodoAttivo(f, o), m = meseAttivo(f, o)
  if (p) return PERIODI.find(([x]) => x === p)![1]
  if (m) return nomeMese(m)
  if (f.da && f.da === f.a) return dataBreve(f.da, o)
  return [f.da && `dal ${dataBreve(f.da, o)}`, f.a && `al ${dataBreve(f.a, o)}`].filter(Boolean).join(' ')
}

export const dateInvertite = (f: Filtro) => !!f.da && !!f.a && f.da > f.a

/** Filtri in uso: testo del chip e filtro che resta togliendolo. */
export function filtriAttivi(f: Filtro, o: string): { testo: string; senza: Filtro }[] {
  const t = f.testo?.trim()
  return [
    t && { testo: `“${t}”`, senza: { ...f, testo: undefined } },
    (f.da || f.a) && { testo: etichettaPeriodo(f, o), senza: { ...f, da: undefined, a: undefined } },
    ...categorieDi(f).map((c) => ({ testo: c, senza: conCategoria(f, c) })),
    f.metodo && { testo: f.metodo, senza: { ...f, metodo: undefined } },
    (f.tipo || f.aperti) && { testo: f.aperti ? 'Da dare aperti' : (TIPO_LABEL[f.tipo as Tipo] ?? f.tipo), senza: { ...f, tipo: undefined, aperti: undefined } },
  ].filter((x) => !!x)
}

/** Aggiunge la categoria al filtro, o la toglie se c'è già. */
export function conCategoria(f: Filtro, c: string): Filtro {
  const ora = categorieDi(f)
  const poi = ora.includes(c) ? ora.filter((x) => x !== c) : [...ora, c]
  return { ...f, categoria: undefined, categorie: poi.length ? poi : undefined }
}

function Gruppo({ titolo, classe = '', children }: { titolo: string; classe?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{titolo}</h3>
      <div className={`chips ${classe}`}>{children}</div>
    </div>
  )
}

/** Periodo, categoria, metodo e tipo. La ricerca per testo sta fuori, in Movimenti. */
export function Filtri({ filtro: f, onCambia }: { filtro: Filtro; onCambia: (f: Filtro) => void }) {
  const { movimenti, impostazioni: { metodi, categorie } } = useStore().dati
  const idErr = useId()
  const o = oggi(), periodo = periodoAttivo(f, o), invertite = dateInvertite(f)
  const mesi = [...new Set(movimenti.map((m) => m.data.slice(0, 7)))].sort().reverse()
  const mese = meseAttivo(f, o)
  // un secondo tocco sul chip attivo toglie il filtro
  const chip = (k: string, attivo: boolean, poi: Filtro, testo: ReactNode = k) => (
    <button key={k} type="button" className="chip" aria-pressed={attivo} onClick={() => onCambia(poi)}>{testo}</button>
  )
  const scelte = categorieDi(f)
  const data = (k: 'da' | 'a', testo: string) => (
    <label>{testo}<input type="date" value={f[k] ?? ''} aria-invalid={invertite || undefined} aria-describedby={invertite ? idErr : undefined} onChange={(e) => onCambia({ ...f, [k]: e.target.value || undefined })} /></label>
  )
  return (
    <div className="card mov-filtri">
      <Gruppo titolo="Periodo" classe="mov-periodi">
        {PERIODI.map(([p, testo]) => (
          <button key={p} type="button" className="chip" aria-pressed={periodo === p} onClick={() => onCambia({ ...f, ...datePeriodo(p, o) })}>{testo}</button>
        ))}
      </Gruppo>
      <div className="mov-date">
        <label>Mese
          <select value={mesi.includes(mese) ? mese : ''} onChange={(e) => onCambia({ ...f, ...(e.target.value ? datePeriodo('mese', o, e.target.value) : datePeriodo('tutto', o)) })}>
            <option value="">Scegli un mese</option>
            {mesi.map((m) => <option key={m} value={m}>{nomeMese(m)}</option>)}
          </select>
        </label>
        {data('da', 'Dal')}
        {data('a', 'Al')}
      </div>
      {invertite && <p id={idErr} className="err" role="alert">La data “Dal” è dopo “Al”: correggi una delle due.</p>}
      <Gruppo titolo="Categorie, anche più di una" classe="mov-categorie">{categorie.map((c) => chip(c.nome, scelte.includes(c.nome), conCategoria(f, c.nome), <><IconaCategoria nome={c.nome} />{c.nome}</>))}</Gruppo>
      <Gruppo titolo="Metodo">{metodi.map((m) => chip(m, f.metodo === m, { ...f, metodo: f.metodo === m ? undefined : m }))}</Gruppo>
      <Gruppo titolo="Tipo">
        {TIPI.map((t) => chip(t, f.tipo === t, { ...f, tipo: f.tipo === t ? undefined : t, aperti: undefined }, TIPO_LABEL[t]))}
        {f.tipo === 'da_dare' && chip('aperti', !!f.aperti, { ...f, aperti: !f.aperti || undefined }, 'Solo non saldati')}
      </Gruppo>
    </div>
  )
}
