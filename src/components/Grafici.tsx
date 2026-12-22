import type { ReactNode } from 'react'
import { percento } from '../analisi'
import { euro } from '../format'

/** Barre orizzontali: classi b-in (entrate) e b-out (uscite). */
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

/** Riga con barra: `quota` 0–100. Con `onClick` tutta la riga è un pulsante. */
export function BarraVoce({ titolo, valore, sotto, quota, cls = '', onClick }: { titolo: ReactNode; valore: string; sotto?: ReactNode; quota: number; cls?: string; onClick?(): void }) {
  const dentro = (
    <>
      <span className="ana-voce-testa"><span>{titolo}</span><b>{valore}</b></span>
      <svg className={`ana-barra ${cls}`} aria-hidden="true"><rect className="ana-fondo" width="100%" height="100%" rx="4" /><rect className="ana-pieno" width={`${Math.min(100, Math.max(quota, quota ? 1 : 0))}%`} height="100%" rx="4" /></svg>
      {sotto && <span className="ana-voce-sotto">{sotto}</span>}
    </>
  )
  return onClick ? <button className="ana-voce" onClick={onClick}>{dentro}</button> : <div className="ana-voce">{dentro}</div>
}

export interface Serie { nome: string; valori: number[]; totale?: number } // un valore cumulato per ogni giorno

/** Due linee cumulate a gradini: piena = periodo scelto, tratteggiata = periodo prima. `giorni` = etichette dell'asse. */
export function LineaCumulata({ ora, prima, giorni }: { ora: Serie; prima: Serie | null; giorni: string[] }) {
  const n = giorni.length
  const max = Math.max(1, ...ora.valori, ...(prima?.valori ?? []))
  const y = (v: number) => 98 - (v / max) * 94
  const tratto = (v: number[]) => `M0 98${v.slice(0, n).map((x, i) => `V${y(x).toFixed(2)}H${(((i + 1) / n) * 100).toFixed(2)}`).join('')}`
  const fine = ora.valori.length
  const cella = (v: number | undefined) => (v === undefined ? '–' : euro(v))
  return (
    <figure className="ana-linea">
      <figcaption className="ana-legenda">
        {[{ ...ora, cls: 'ana-ora' }, ...(prima ? [{ ...prima, cls: 'ana-prima' }] : [])].map((s) => (
          <span key={s.cls}><svg width="28" height="8" aria-hidden="true"><path className={s.cls} d="M0 4H28" /></svg>{s.nome}: <b>{euro(s.totale ?? s.valori.at(-1) ?? 0)}</b></span>
        ))}
      </figcaption>
      <svg className="ana-tela" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="ana-base" d="M0 98H100" />
        {prima && <path className="ana-prima" d={tratto(prima.valori)} />}
        <path className="ana-ora" d={tratto(ora.valori)} />
        {fine > 0 && <path className="ana-ora ana-punto" d={`M${(fine / n) * 100} ${y(ora.valori[fine - 1])}h0`} />}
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

/** Una barra sola divisa in parti: ogni parte ha anche una trama diversa e la sua etichetta scritta. */
export function BarraDivisa({ parti }: { parti: { nome: string; v: number }[] }) {
  const tot = parti.reduce((s, p) => s + p.v, 0)
  return (
    <>
      <div className="ana-divisa" aria-hidden="true">{parti.map((p, i) => <i key={p.nome} className={`ana-t${i % 4}`} style={{ flexGrow: p.v }} />)}</div>
      <ul className="ana-parti">
        {parti.map((p, i) => <li key={p.nome}><i className={`ana-t${i % 4}`} aria-hidden="true" />{p.nome} <b>{euro(p.v)}</b> ({percento((p.v / tot) * 100)})</li>)}
      </ul>
    </>
  )
}
