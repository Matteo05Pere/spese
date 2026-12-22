import { useRef, useState } from 'react'
import { norm } from './calc'
import { fromCsv, fromJson, toCsv, toJson } from './backup'
import { fmtData } from './date'
import { useStore } from './store'
import type { Dati } from './types'

function scarica(nome: string, testo: string, tipo: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([testo], { type: tipo }))
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000) // alcuni browser avviano il download in ritardo
}

const invioSalva = (e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && e.currentTarget.blur()
const stessoNome = (a: string, b: string) => norm(a.trim()) === norm(b.trim())

export function Impostazioni() {
  const { dati, trasforma, modImp } = useStore()
  const { metodi, categorie } = dati.impostazioni
  const [nuovoMetodo, setNM] = useState('')
  const [nuovaCat, setNC] = useState('')
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const inUso = (k: 'metodo' | 'categoria', v: string) => dati.movimenti.some((m) => m[k] === v)

  // input non controllati: se la rinomina viene rifiutata riporto il campo al valore vero
  const rinomina = (k: 'metodo' | 'categoria', vecchio: string, nuovo: string, campo: HTMLInputElement) => {
    nuovo = nuovo.trim()
    const lista = k === 'metodo' ? metodi : categorie.map((c) => c.nome)
    const rifiuta = (m: string) => ((campo.value = vecchio), setMsg(m))
    if (nuovo === vecchio) return
    if (!nuovo) return rifiuta('Il nome non può essere vuoto')
    if (vecchio === 'Altro' && k === 'categoria') return rifiuta('"Altro" non si può rinominare')
    if (lista.some((x) => x !== vecchio && stessoNome(x, nuovo))) return rifiuta(`"${nuovo}" esiste già`)
    // trasforma rilegge il DB: la rinomina non cancella ciò che è stato scritto da un'altra scheda
    trasforma((d) => ({
      ...d,
      impostazioni:
        k === 'metodo'
          ? { ...d.impostazioni, metodi: d.impostazioni.metodi.map((x) => (x === vecchio ? nuovo : x)) }
          : { ...d.impostazioni, categorie: d.impostazioni.categorie.map((c) => (c.nome === vecchio ? { ...c, nome: nuovo } : c)) },
      movimenti: d.movimenti.map((m) => (m[k] === vecchio ? { ...m, [k]: nuovo } : m)),
    }))
  }

  const parole = (c: string, testo: string, campo: HTMLInputElement) => {
    const nuove = testo.split(',').map((p) => p.trim()).filter(Boolean)
    const doppie = nuove.filter((p) => categorie.some((x) => x.nome !== c && x.parole.some((q) => stessoNome(p, q))))
    if (doppie.length) setMsg(`Attenzione: "${doppie.join('", "')}" è già parola chiave di un'altra categoria: nell'inserimento rapido vince la prima della lista.`)
    if (nuove.join(',') === categorie.find((x) => x.nome === c)?.parole.join(',')) return
    modImp((i) => ({ ...i, categorie: i.categorie.map((x) => (x.nome === c ? { ...x, parole: nuove } : x)) }))
    campo.value = nuove.join(', ')
  }

  const aggiungi = (k: 'metodo' | 'categoria', nome: string, reset: () => void) => {
    nome = nome.trim()
    const lista = k === 'metodo' ? metodi : categorie.map((c) => c.nome)
    if (!nome) return
    if (lista.some((x) => stessoNome(x, nome))) return setMsg(`"${nome}" esiste già`)
    modImp((i) => (k === 'metodo' ? { ...i, metodi: [...i.metodi, nome] } : { ...i, categorie: [...i.categorie, { nome, parole: [] }] })).then((ok) => ok && reset())
  }

  const importa = async (f: File) => {
    try {
      const testo = await f.text()
      if (f.name.toLowerCase().endsWith('.csv')) {
        const nuovi = fromCsv(testo)
        if (!nuovi.length) throw new Error('il CSV non contiene movimenti')
        const chiave = (m: { data: string; importo: number; tipo: string; metodo: string; categoria: string; nota: string }) => [m.data, m.importo, m.tipo, m.metodo, m.categoria, m.nota].join('|')
        const esistenti = new Set(dati.movimenti.map(chiave))
        const doppi = nuovi.filter((m) => esistenti.has(chiave(m))).length
        if (doppi && !confirm(`${doppi} righe su ${nuovi.length} sono identiche a movimenti già presenti (forse hai già importato questo file). Importare comunque tutto?`)) return
        const ok = await trasforma((d) => {
          // nomi già esistenti (anche con maiuscole diverse) vengono riusati, non duplicati
          const metodi = [...d.impostazioni.metodi]
          const cat = [...d.impostazioni.categorie]
          const trova = (lista: string[], n: string) => lista.find((x) => stessoNome(x, n))
          const movimenti = nuovi.map((m) => {
            const mm = trova(metodi, m.metodo) ?? (metodi.push(m.metodo), m.metodo)
            const cc = trova(cat.map((c) => c.nome), m.categoria) ?? (cat.push({ nome: m.categoria, parole: [] }), m.categoria)
            return { ...m, metodo: mm, categoria: cc }
          })
          return { ...d, movimenti: [...d.movimenti, ...movimenti], impostazioni: { metodi, categorie: cat } }
        })
        setMsg(ok ? `Aggiunti ${nuovi.length} movimenti dal CSV` : 'Import non riuscito: non è stato salvato nulla')
      } else {
        const d: Dati = fromJson(testo)
        if (!confirm(`Questo SOSTITUISCE tutti i dati attuali con quelli del file (${d.movimenti.length} movimenti). Continuare?`)) return
        const ok = await trasforma(() => d)
        setMsg(ok ? 'Backup ripristinato' : "Ripristino non riuscito: i dati attuali sono rimasti com'erano")
      }
    } catch (e) {
      setMsg(`Import non riuscito: ${(e as Error).message}`)
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  return (
    <>
      <h2>Impostazioni</h2>
      {msg && <p className="card msg-sticky" role="status">{msg}</p>}
      <section className="card">
        <h3>Metodi di pagamento</h3>
        <ul className="lista">
          {metodi.map((m) => (
            <li key={m}>
              <input defaultValue={m} aria-label={`Rinomina ${m}`} onKeyDown={invioSalva} onBlur={(e) => rinomina('metodo', m, e.target.value, e.target)} />
              <button className="icona" aria-label={`Elimina ${m}`} disabled={inUso('metodo', m) || metodi.length < 2} title={inUso('metodo', m) ? 'In uso' : ''} onClick={() => modImp((i) => ({ ...i, metodi: i.metodi.filter((x) => x !== m) }))}>✕</button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={(e) => { e.preventDefault(); aggiungi('metodo', nuovoMetodo, () => setNM('')) }}>
          <input value={nuovoMetodo} onChange={(e) => setNM(e.target.value)} placeholder="Nuovo metodo" aria-label="Nuovo metodo" /><button>Aggiungi</button>
        </form>
      </section>
      <section className="card">
        <h3>Categorie</h3>
        <p className="sub">Le parole chiave servono all'inserimento rapido (separate da virgola). Anche il nome della categoria vale come parola chiave.</p>
        <ul className="lista">
          {categorie.map((c, i) => (
            <li key={i} className="cat">
              <input key={c.nome} defaultValue={c.nome} aria-label={`Rinomina ${c.nome}`} onKeyDown={invioSalva} onBlur={(e) => rinomina('categoria', c.nome, e.target.value, e.target)} />
              <input key={c.parole.join(',')} defaultValue={c.parole.join(', ')} aria-label={`Parole chiave di ${c.nome}`} onKeyDown={invioSalva} onBlur={(e) => parole(c.nome, e.target.value, e.target)} />
              <button className="icona" aria-label={`Elimina ${c.nome}`} disabled={inUso('categoria', c.nome) || c.nome === 'Altro'} title={inUso('categoria', c.nome) ? 'In uso' : ''} onClick={() => (!c.parole.length || confirm(`Eliminare la categoria "${c.nome}" e le sue parole chiave?`)) && modImp((x) => ({ ...x, categorie: x.categorie.filter((y) => y.nome !== c.nome) }))}>✕</button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={(e) => { e.preventDefault(); aggiungi('categoria', nuovaCat, () => setNC('')) }}>
          <input value={nuovaCat} onChange={(e) => setNC(e.target.value)} placeholder="Nuova categoria" aria-label="Nuova categoria" /><button>Aggiungi</button>
        </form>
      </section>
      <section className="card">
        <h3>Backup</h3>
        <div className="row">
          <button onClick={() => scarica(`spese-${fmtData(new Date())}.json`, toJson(dati), 'application/json')}>Esporta JSON (completo)</button>
          <button className="sec" onClick={() => scarica(`spese-${fmtData(new Date())}.csv`, toCsv(dati.movimenti), 'text/csv')}>Esporta CSV (movimenti)</button>
        </div>
        <label>Importa (.json sostituisce tutto, .csv aggiunge movimenti)
          <input ref={file} type="file" accept=".json,.csv" onChange={(e) => e.target.files?.[0] && importa(e.target.files[0])} />
        </label>
        <p className="sub">{dati.movimenti.length} movimenti. I dati stanno solo in questo browser: fai un backup JSON ogni tanto, finché non c'è il cloud.</p>
      </section>
    </>
  )
}
