import { useEffect, useRef, useState } from 'react'
import { filtra, giorniAZero, mediaGiornaliera, perCategoria, perGiorno, perMese, topSpese, totali, type Filtro } from './calc'
import { addGiorni, dataLunga, fmtData, giorniNelMese, MESI, MESI_BREVI, oggi } from './date'
import { breve, euro } from './money'
import { useStore } from './store'
import { Barre, ListaMov, MovForm, Rapido, RiquadroTotali } from './ui'
import { TIPI, TIPO_LABEL } from './types'

const ordina = <T extends { data: string }>(a: T[]) => [...a].sort((x, y) => y.data.localeCompare(x.data))

function NotaGiorno({ giorno }: { giorno: string }) {
  const { dati, nota } = useStore()
  const [t, setT] = useState(dati.note[giorno] ?? '')
  const ultima = useRef({ t, salvata: dati.note[giorno] ?? '', nota })
  ultima.current = { t, salvata: ultima.current.salvata, nota }
  // salva dopo mezzo secondo senza scrivere, e subito se l'app va in background o il giorno cambia
  const salva = () => {
    const { t, salvata, nota } = ultima.current
    if (t.trim() === salvata) return
    ultima.current.salvata = t.trim()
    nota(giorno, t.trim())
  }
  useEffect(() => {
    const id = setTimeout(salva, 500)
    return () => clearTimeout(id)
  }, [t])
  useEffect(() => {
    const nascosta = () => document.visibilityState === 'hidden' && salva()
    document.addEventListener('visibilitychange', nascosta)
    window.addEventListener('pagehide', salva)
    return () => (document.removeEventListener('visibilitychange', nascosta), window.removeEventListener('pagehide', salva), salva())
  }, [])
  return (
    <label className="card">Nota del giorno
      <textarea rows={3} value={t} onChange={(e) => setT(e.target.value)} onBlur={salva} placeholder="Cosa hai fatto, a grandi linee…" />
    </label>
  )
}

export function Giorno({ giorno, setGiorno }: { giorno: string; setGiorno: (g: string) => void }) {
  const { dati } = useStore()
  const [aggiungi, setAggiungi] = useState(false)
  const movs = dati.movimenti.filter((m) => m.data === giorno)
  return (
    <>
      <div className="nav">
        <button aria-label="Giorno precedente" onClick={() => setGiorno(addGiorni(giorno, -1))}>‹</button>
        <input type="date" aria-label="Giorno" value={giorno} onChange={(e) => e.target.value && setGiorno(e.target.value)} />
        <button aria-label="Giorno successivo" onClick={() => setGiorno(addGiorni(giorno, 1))}>›</button>
        {giorno !== oggi() && <button className="sec" onClick={() => setGiorno(oggi())}>Oggi</button>}
      </div>
      <h2>{dataLunga(giorno)}</h2>
      <Rapido base={giorno} />
      <RiquadroTotali t={totali(movs)} />
      <NotaGiorno key={giorno} giorno={giorno} />
      <ListaMov movs={movs} />
      {aggiungi ? <MovForm key={giorno} iniziale={{ data: giorno }} onDone={() => setAggiungi(false)} /> : <button className="sec" onClick={() => setAggiungi(true)}>+ Aggiungi con modulo</button>}
    </>
  )
}

export function Calendario({ mese, setMese, apri }: { mese: string; setMese: (m: string) => void; apri: (g: string) => void }) {
  const { dati } = useStore()
  const [y, m] = mese.split('-').map(Number)
  const sposta = (n: number) => setMese(fmtData(new Date(y, m - 1 + n, 1)).slice(0, 7))
  const movs = dati.movimenti.filter((x) => x.data.startsWith(mese))
  const pg = perGiorno(movs)
  const vuoti = (new Date(y, m - 1, 1).getDay() + 6) % 7 // settimana da lunedì
  return (
    <>
      <div className="nav">
        <button aria-label="Mese precedente" onClick={() => sposta(-1)}>‹</button>
        <h2>{MESI[m - 1]} {y}</h2>
        <button aria-label="Mese successivo" onClick={() => sposta(1)}>›</button>
      </div>
      <RiquadroTotali t={totali(movs)} />
      <div className="cal">
        {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, i) => <b key={i} className="cal-h">{d}</b>)}
        {Array.from({ length: vuoti }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: giorniNelMese(y, m) }, (_, i) => {
          const g = `${mese}-${String(i + 1).padStart(2, '0')}`
          const t = totali(pg[g] ?? [])
          return (
            <button key={g} className={`cella${g === oggi() ? ' oggi' : ''}`} onClick={() => apri(g)} aria-label={`${i + 1} ${MESI[m - 1]}: uscite ${euro(t.uscite)}${t.entrate > 0 ? `, entrate ${euro(t.entrate)}` : ''}`}>
              <span>{i + 1}</span>
              {t.uscite > 0 && <small className="out">{breve(t.uscite)}</small>}
              {t.entrate > 0 && <small className="in">+{breve(t.entrate)}</small>}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function Elenco({ apri }: { apri: (g: string) => void }) {
  const { dati } = useStore()
  const [f, setF] = useState<Filtro>({})
  const set = (k: keyof Filtro) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const res = ordina(filtra(dati.movimenti, f))
  const { metodi, categorie } = dati.impostazioni
  return (
    <>
      <h2>Movimenti</h2>
      <form className="card form" onSubmit={(e) => e.preventDefault()}>
        <label>Dal<input type="date" value={f.da ?? ''} onChange={set('da')} /></label>
        <label>Al<input type="date" value={f.a ?? ''} onChange={set('a')} /></label>
        <label>Categoria<select value={f.categoria ?? ''} onChange={set('categoria')}><option value="">Tutte</option>{categorie.map((c) => <option key={c.nome}>{c.nome}</option>)}</select></label>
        <label>Metodo<select value={f.metodo ?? ''} onChange={set('metodo')}><option value="">Tutti</option>{metodi.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Tipo<select value={f.tipo ?? ''} onChange={set('tipo')}><option value="">Tutti</option>{TIPI.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></label>
        <label>Cerca<input type="search" value={f.testo ?? ''} onChange={set('testo')} placeholder="testo o categoria" /></label>
        <button type="button" className="sec" onClick={() => setF({})}>Azzera filtri</button>
      </form>
      {f.da && f.a && f.da > f.a && <p className="err" role="alert">Intervallo non valido: "Dal" è dopo "Al".</p>}
      <RiquadroTotali t={totali(res)} titolo={`${res.length} movimenti`} />
      {res.length > 300 && <p className="vuoto">Mostro i primi 300 — restringi i filtri per vedere gli altri.</p>}
      <ListaMov movs={res.slice(0, 300)} mostraData />
      {res.length > 0 && <button className="sec" onClick={() => apri(res[0].data)}>Apri il giorno più recente</button>}
    </>
  )
}

export function Anno({ anno, setAnno, apriMese }: { anno: number; setAnno: (a: number) => void; apriMese: (m: string) => void }) {
  const { dati } = useStore()
  const movs = dati.movimenti.filter((m) => m.data.startsWith(String(anno)))
  const pm = perMese(movs)
  const righe = MESI.map((_, i) => {
    const k = `${anno}-${String(i + 1).padStart(2, '0')}`
    return { k, nome: MESI_BREVI[i], t: totali(pm[k] ?? []) }
  })
  return (
    <>
      <div className="nav">
        <button aria-label="Anno precedente" onClick={() => setAnno(anno - 1)}>‹</button>
        <h2>{anno}</h2>
        <button aria-label="Anno successivo" onClick={() => setAnno(anno + 1)}>›</button>
      </div>
      <RiquadroTotali t={totali(movs)} />
      <table className="tab">
        <thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Saldo</th></tr></thead>
        <tbody>
          {righe.map((r) => (
            <tr key={r.k}>
              <td><button className="link" onClick={() => apriMese(r.k)}>{r.nome}</button></td>
              <td className="in">{euro(r.t.entrate)}</td><td className="out">{euro(r.t.uscite)}</td><td>{euro(r.t.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Uscite per mese</h3>
      <Barre righe={righe.map((r) => ({ label: r.nome, valori: [{ v: r.t.uscite, cls: 'b-out' }], testo: euro(r.t.uscite) }))} />
    </>
  )
}

type Periodo = 'mese' | 'anno' | 'tutto'
export function Grafici({ mese }: { mese: string }) {
  const { dati } = useStore()
  const [per, setPer] = useState<Periodo>('mese')
  const [m, setM] = useState(mese)
  const [a, setA] = useState(Number(mese.slice(0, 4)))
  const [aTesto, setATesto] = useState(String(a)) // si applica solo con 4 cifre, così il campo si può svuotare
  const tutte = dati.movimenti
  let da: string, al: string
  if (per === 'mese') (da = `${m}-01`), (al = `${m}-${giorniNelMese(+m.slice(0, 4), +m.slice(5))}`)
  else if (per === 'anno') (da = `${a}-01-01`), (al = `${a}-12-31`)
  else (da = tutte.reduce((x, y) => (y.data < x ? y.data : x), oggi())), (al = tutte.reduce((x, y) => (y.data > x ? y.data : x), oggi()))
  const movs = filtra(tutte, { da, a: al })
  const t = totali(movs)
  // media e giorni a zero contano solo fino a oggi: i giorni futuri non sono "a zero"
  const alOggi = al > oggi() ? oggi() : al
  const fino = filtra(movs, { a: alOggi })
  const cat = perCategoria(movs)
  const gruppi = per === 'mese' ? perGiorno(movs) : perMese(movs)
  const andamento = Object.keys(gruppi).sort().map((k) => {
    const x = totali(gruppi[k])
    return { label: per === 'mese' ? k.slice(8) : k, valori: [{ v: x.entrate, cls: 'b-in' }, { v: x.uscite, cls: 'b-out' }], testo: euro(x.saldo) }
  })
  return (
    <>
      <h2>Analisi</h2>
      <div className="card form">
        <label>Periodo<select value={per} onChange={(e) => setPer(e.target.value as Periodo)}><option value="mese">Mese</option><option value="anno">Anno</option><option value="tutto">Tutto</option></select></label>
        {per === 'mese' && <label>Mese<input type="month" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></label>}
        {per === 'anno' && <label>Anno<input inputMode="numeric" value={aTesto} onChange={(e) => (setATesto(e.target.value), /^\d{4}$/.test(e.target.value) && setA(+e.target.value))} /></label>}
      </div>
      <RiquadroTotali t={t} />
      <section className="card tot">
        <span>Media giornaliera <b>{euro(mediaGiornaliera(fino, da, alOggi))}</b></span>
        <span>Giorni a zero spese <b>{giorniAZero(fino, da, alOggi)}</b></span>
      </section>
      <h3>Spese per categoria</h3>
      <Barre righe={cat.map((c) => ({ label: c.categoria, valori: [{ v: c.totale, cls: 'b-out' }], testo: `${euro(c.totale)} · ${Math.round((c.totale / (t.uscite || 1)) * 100)}%` }))} />
      <h3>Andamento ({per === 'mese' ? 'per giorno' : 'per mese'}: entrate verdi, uscite rosse, saldo a destra)</h3>
      <Barre righe={andamento} />
      <h3>Contanti contro carta (uscite)</h3>
      <Barre righe={Object.entries(t.perMetodo).map(([k, v]) => ({ label: k, valori: [{ v: v.uscite, cls: 'b-out' }], testo: euro(v.uscite) }))} />
      <h3>Le 10 spese più alte</h3>
      <ListaMov movs={topSpese(movs, 10)} mostraData />
    </>
  )
}
