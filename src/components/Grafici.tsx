import { useId, type CSSProperties, type ReactNode } from 'react'
import { percento } from '../analisi'
import { euro } from '../format'

/** Barre orizzontali: classi b-in (entrate) e b-out (uscite). */
export function Barre({ righe }: { righe: { label: string; valori: { v: number; cls: string }[]; testo: ReactNode }[] }) {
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

/** Barra sottile: `quota` 0–100. Prende la tinta della categoria con `colore-cat`, altrimenti il teal; `cls` anche per gli stati del budget. */
export function Barra({ quota, cls = '', style }: { quota: number; cls?: string; style?: CSSProperties }) {
  return <span className={`ana-barra ${cls}`} style={style} aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(quota, quota ? 2 : 0))}%` }} /></span>
}

export interface Serie { nome: string; valori: number[]; totale?: number } // un valore cumulato per ogni giorno

/** Due linee cumulate, da mettere nella scheda eroe: piena con area = periodo scelto, tratteggiata = periodo prima. `giorni` = etichette dell'asse. */
export function LineaCumulata({ ora, prima, giorni }: { ora: Serie; prima: Serie | null; giorni: string[] }) {
  const n = giorni.length
  const max = Math.max(1, ...ora.valori, ...(prima?.valori ?? []))
  const x = (i: number) => (((i + 1) / n) * 100).toFixed(2)
  const y = (v: number) => (98 - (v / max) * 92).toFixed(2)
  const tratto = (v: number[]) => `M0 98${v.slice(0, n).map((e, i) => `L${x(i)} ${y(e)}`).join('')}`
  const ultimo = ora.valori.length - 1
  const sfumatura = useId()
  const cella = (v: number | undefined) => (v === undefined ? '–' : euro(v))
  return (
    <figure className="ana-linea">
      <figcaption className="ana-legenda">
        {[{ ...ora, cls: 'ana-ora' }, ...(prima ? [{ ...prima, cls: 'ana-prima' }] : [])].map((s) => (
          <span key={s.cls}><svg width="22" height="8" aria-hidden="true"><path className={s.cls} d="M1 4H21" /></svg>{s.nome}: <b>{euro(s.totale ?? s.valori.at(-1) ?? 0)}</b></span>
        ))}
      </figcaption>
      <svg className="ana-tela" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={sfumatura} x1="0" y1="0" x2="0" y2="1"><stop className="ana-su" /><stop className="ana-giu" offset="1" /></linearGradient></defs>
        <path className="ana-base" d="M0 98H100" />
        {ultimo >= 0 && <path d={`${tratto(ora.valori)}V98Z`} style={{ fill: `url(#${sfumatura})` }} />}
        {prima && <path className="ana-prima" d={tratto(prima.valori)} />}
        <path className="ana-ora" d={tratto(ora.valori)} />
        {ultimo >= 0 && ['ana-alone', 'ana-punto'].map((c) => <path key={c} className={`ana-ora ${c}`} d={`M${x(ultimo)} ${y(ora.valori[ultimo])}h0`} />)}
      </svg>
      <div className="ana-asse" aria-hidden="true">{[0, Math.floor((n - 1) / 2), n - 1].filter((g, i, t) => t.indexOf(g) === i).map((g) => <span key={g}>{giorni[g]}</span>)}</div>
      <div className="sr-only">
        <table>
          <caption>Uscite accumulate giorno per giorno</caption>
          <thead><tr><th scope="col">Giorno</th><th scope="col">{ora.nome}</th>{prima && <th scope="col">{prima.nome}</th>}</tr></thead>
          <tbody>{giorni.map((g, i) => <tr key={g}><th scope="row">{g}</th><td>{cella(ora.valori[i])}</td>{prima && <td>{cella(prima.valori[i])}</td>}</tr>)}</tbody>
        </table>
      </div>
    </figure>
  )
}

/** Una barra sola divisa in parti; sotto, nello stesso ordine, l'etichetta scritta di ognuna. */
export function BarraDivisa({ parti }: { parti: { nome: string; v: number }[] }) {
  const tot = parti.reduce((s, p) => s + p.v, 0)
  return (
    <>
      <div className="ana-divisa" aria-hidden="true">{parti.map((p, i) => <i key={p.nome} className={`ana-t${i % 4}`} style={{ flexGrow: p.v }} />)}</div>
      <ul className="ana-parti">
        {parti.map((p, i) => <li key={p.nome}><span><i className={`ana-t${i % 4}`} aria-hidden="true" />{p.nome}</span> <b>{euro(p.v)}</b> <small>{percento((p.v / tot) * 100)}</small></li>)}
      </ul>
    </>
  )
}
