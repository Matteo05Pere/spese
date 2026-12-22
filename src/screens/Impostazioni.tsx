import { useEffect, useRef, useState, type ReactNode } from 'react'
import { version } from '../../package.json'
import { fromCsv, fromJson, stessoNome, toCsv, toJson, unisciCsv } from '../backup'
import { conBudget, rinominaVoce, senzaCategoria } from '../budget'
import { IconaCategoria } from '../components/IconaCategoria'
import { Icona } from '../components/Icone'
import { Segmenti } from '../components/Segmenti'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/Toast'
import { giorniTra, oggi } from '../date'
import { euro } from '../format'
import { aCentesimiModulo } from '../money'
import { serveBackup, ultimoBackup } from '../promemoria'
import { scarica } from '../scarica'
import { useStore } from '../store'
import { leggiTema, scegliTema, TEMI } from '../tema'
import type { Dati, Impostazioni as Imp, Movimento } from '../types'

type Chiave = 'metodo' | 'categoria'
const quanti = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`
const nomiDi = (i: Imp, k: Chiave) => (k === 'metodo' ? i.metodi : i.categorie.map((c) => c.nome))

export function Impostazioni() {
  const { impostazioni } = useStore().dati
  const [tema, setTema] = useState(leggiTema)
  const b = impostazioni.budget
  const conLimite = Object.keys(b?.perCategoria ?? {}).length
  const statoBudget = [b?.totale && `${euro(b.totale)} al mese`, conLimite && quanti(conLimite, 'categoria', 'categorie')].filter(Boolean).join(' · ')
  return (
    <div className="colonne">
      <div className="lato"><Backup /></div>
      <div>
        <Sezione titolo="Budget" stato={statoBudget || 'Nessuno'}><FormBudget /></Sezione>
        <Sezione titolo="Categorie" stato={String(impostazioni.categorie.length)}><Elenco k="categoria" /></Sezione>
        <Sezione titolo="Metodi di pagamento" stato={String(impostazioni.metodi.length)}><Elenco k="metodo" /></Sezione>
        <Sezione titolo="Tema" stato={TEMI.find(([t]) => t === tema)![1]}>
          <Segmenti etichetta="Tema" valori={TEMI} valore={tema} onCambia={(t) => (scegliTema(t), setTema(t))} />
          <p className="imp-testo">Automatico segue il tema del dispositivo. La scelta vale solo qui e non entra nel backup.</p>
        </Sezione>
        <Sezione titolo="Informazioni"><Informazioni /></Sezione>
      </div>
    </div>
  )
}

function Sezione({ titolo, stato, children }: { titolo: string; stato?: string; children: ReactNode }) {
  return (
    <details className="card imp-sez">
      <summary><h2>{titolo}</h2>{stato && <span>{stato}</span>}<Icona nome="giu" dim={20} /></summary>
      {children}
    </details>
  )
}

function Backup() {
  const { dati, trasforma, backupFatto } = useStore()
  const { mostra } = useToast()
  const json = useRef<HTMLInputElement>(null)
  const csv = useRef<HTMLInputElement>(null)
  const ultimo = ultimoBackup()
  const giorni = ultimo ? Math.max(0, giorniTra(ultimo, oggi()) - 1) : null
  const serve = serveBackup(dati)

  const esporta = () => {
    scarica(`spese-${oggi()}.json`, toJson(dati), 'application/json')
    backupFatto()
    mostra({ testo: 'Backup creato: controlla i download' }) // il browser non dice se il file è arrivato davvero
  }
  const ripristina = async (testo: string) => {
    const d: Dati = fromJson(testo)
    if (!confirm(`Questo SOSTITUISCE tutti i dati attuali con quelli del file (${quanti(d.movimenti.length, 'movimento', 'movimenti')}). Continuare?`)) return
    const ok = await trasforma(() => d)
    mostra({ testo: ok ? 'Backup ripristinato' : "Ripristino non riuscito: i dati attuali sono rimasti com'erano" })
  }
  const aggiungiCsv = async (testo: string) => {
    const nuovi = fromCsv(testo)
    if (!nuovi.length) throw new Error('il CSV non contiene movimenti')
    const chiave = (m: Movimento) => [m.data, m.importo, m.tipo, m.metodo, m.categoria, m.nota].join('|')
    const esistenti = new Set(dati.movimenti.map(chiave))
    // confronto dopo aver ricondotto i nomi a quelli esistenti: "carta" nel file è la "Carta" già salvata
    const doppi = unisciCsv(dati, nuovi).movimenti.slice(dati.movimenti.length).filter((m) => esistenti.has(chiave(m))).length
    if (doppi && !confirm(`${doppi} righe su ${nuovi.length} sono identiche a movimenti già presenti (forse hai già importato questo file). Importare comunque tutto?`)) return
    const ok = await trasforma((d) => unisciCsv(d, nuovi))
    mostra({ testo: ok ? `Aggiunti ${quanti(nuovi.length, 'movimento', 'movimenti')} dal CSV` : 'Import non riuscito: non è stato salvato nulla' })
  }
  const leggi = (importa: (testo: string) => Promise<void>) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const campo = e.target
    const f = campo.files?.[0]
    if (!f) return
    try {
      await importa(await f.text())
    } catch (err) {
      mostra({ testo: `Import non riuscito: ${(err as Error).message}`, durata: 10000 })
    } finally {
      campo.value = '' // così si può scegliere di nuovo lo stesso file
    }
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      <p className={serve ? 'imp-avviso' : 'imp-testo'}>
        <b>Ultimo backup: {giorni === null ? 'mai' : giorni === 0 ? 'oggi' : giorni === 1 ? 'ieri' : `${giorni} giorni fa`}</b>
        {serve && <> È il momento di farne uno: se perdi il telefono o svuoti il browser, i dati si perdono.</>}
      </p>
      <div className="imp-azioni">
        <button type="button" onClick={esporta}>Fai il backup completo</button>
        <button type="button" className="sec" onClick={() => json.current!.click()}>Ripristina un backup</button>
      </div>
      <p className="imp-testo">Il backup (file JSON) contiene tutto. Ripristinarlo sostituisce i dati attuali.</p>
      <h3>Excel e fogli di calcolo</h3>
      <div className="imp-azioni">
        <button type="button" className="sec" onClick={() => (scarica(`spese-${oggi()}.csv`, toCsv(dati.movimenti), 'text/csv'), mostra({ testo: 'CSV creato: controlla i download' }))}>Esporta CSV</button>
        <button type="button" className="sec" onClick={() => csv.current!.click()}>Aggiungi da CSV</button>
      </div>
      <p className="imp-testo">Il CSV contiene solo i movimenti, senza diario, budget e "saldato": non sostituisce il backup.</p>
      <input ref={json} type="file" accept=".json,application/json" hidden aria-label="File di backup JSON" onChange={leggi(ripristina)} />
      <input ref={csv} type="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel" hidden aria-label="File CSV" onChange={leggi(aggiungiCsv)} />
    </section>
  )
}

const TOTALE = '' // chiave del limite totale: nessuna categoria ha il nome vuoto

function FormBudget() {
  const { dati: { impostazioni }, modImp } = useStore()
  const { mostra } = useToast()
  // solo i campi toccati: gli altri seguono sempre i dati salvati, anche dopo un ripristino
  const [modifiche, setModifiche] = useState<ReadonlyMap<string, string>>(new Map())
  const [errori, setErrori] = useState<string[]>([])
  const form = useRef<HTMLFormElement>(null)
  const { totale, perCategoria } = impostazioni.budget ?? {}
  const salvati = new Map(Object.entries(perCategoria ?? {}))
  if (totale) salvati.set(TOTALE, totale)
  const chiavi = [TOTALE, ...impostazioni.categorie.map((c) => c.nome)]
  const testo = (k: string) => modifiche.get(k) ?? (salvati.get(k) ? (salvati.get(k)! / 100).toFixed(2).replace('.', ',') : '')

  const salva = async (e: React.FormEvent) => {
    e.preventDefault()
    const toccati = chiavi.filter((k) => modifiche.has(k)).map((k) => ({ k, vuoto: !testo(k).trim(), limite: aCentesimiModulo(testo(k)) }))
    const sbagliati = toccati.filter((c) => !c.vuoto && !c.limite).map((c) => c.k)
    setErrori(sbagliati)
    if (sbagliati.length) return form.current!.querySelectorAll('input')[chiavi.indexOf(sbagliati[0])].focus()
    if (!(await modImp((i) => toccati.reduce((r, { k, limite }) => conBudget(r, limite, k === TOTALE ? undefined : k), i)))) return
    setModifiche(new Map())
    mostra({ testo: 'Budget salvato' })
  }
  const campo = (k: string) => (
    <input inputMode="decimal" autoComplete="off" placeholder="Nessuno" value={testo(k)} onChange={(e) => setModifiche(new Map(modifiche).set(k, e.target.value))} aria-invalid={errori.includes(k) || undefined} aria-describedby={errori.includes(k) ? 'err-budget' : undefined} />
  )
  return (
    <form ref={form} onSubmit={salva} noValidate>
      <p className="imp-testo">Quanto vuoi spendere al mese, in euro. Campo vuoto = nessun budget. Vale per tutti i mesi, anche quelli passati.</p>
      <label className="imp-totale">Totale mensile (€){campo(TOTALE)}</label>
      <h3>Per categoria (€)</h3>
      <ul className="imp-budget">
        {chiavi.slice(1).map((k) => <li key={k}><label><IconaCategoria nome={k} /><span>{k}</span>{campo(k)}</label></li>)}
      </ul>
      {errori.length > 0 && <p id="err-budget" className="err" role="alert">Importo non valido (es. 250 oppure 1.234,56)</p>}
      <button type="submit" disabled={!modifiche.size}>Salva budget</button>
    </form>
  )
}

function Elenco({ k }: { k: Chiave }) {
  const { dati, modImp } = useStore()
  const { mostra } = useToast()
  const [nuovo, setNuovo] = useState('')
  const [aperta, setAperta] = useState<string | null>(null)
  const nomi = nomiDi(dati.impostazioni, k)
  const usi = (nome: string) => dati.movimenti.filter((m) => m[k] === nome).length

  const aggiungi = async (e: React.FormEvent) => {
    e.preventDefault()
    const nome = nuovo.trim()
    if (!nome) return
    if (nomi.some((x) => stessoNome(x, nome))) return mostra({ testo: `"${nome}" esiste già` })
    const ok = await modImp((i) => (k === 'metodo' ? { ...i, metodi: [...i.metodi, nome] } : { ...i, categorie: [...i.categorie, { nome, parole: [] }] }))
    if (!ok) return
    setNuovo('')
    mostra({ testo: `"${nome}" ${k === 'metodo' ? 'aggiunto' : 'aggiunta'}` })
  }
  const etichetta = k === 'metodo' ? 'Nuovo metodo' : 'Nuova categoria'
  return (
    <>
      {k === 'categoria' && <p className="imp-testo">Le parole chiave scelgono la categoria nell'inserimento rapido. Tocca una categoria per cambiarle.</p>}
      <ul className="imp-elenco">
        {nomi.map((nome, i) => (
          <li key={nome}>
            <button type="button" onClick={() => setAperta(nome)}>
              {k === 'categoria' && <IconaCategoria nome={nome} />}
              <span>{nome}<small>{[k === 'categoria' && quanti(dati.impostazioni.categorie[i].parole.length, 'parola chiave', 'parole chiave'), quanti(usi(nome), 'movimento', 'movimenti')].filter(Boolean).join(' · ')}</small></span>
              <Icona nome="destra" dim={20} />
            </button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={aggiungi}>
        <input value={nuovo} onChange={(e) => setNuovo(e.target.value)} placeholder={etichetta} aria-label={etichetta} autoComplete="off" /><button type="submit">Aggiungi</button>
      </form>
      {aperta !== null && <FoglioVoce k={k} nome={aperta} usi={usi(aperta)} onClose={() => setAperta(null)} />}
    </>
  )
}

function FoglioVoce({ k, nome, usi, onClose }: { k: Chiave; nome: string; usi: number; onClose: () => void }) {
  const { dati: { impostazioni }, trasforma, modImp } = useStore()
  const { mostra } = useToast()
  const vecchie = impostazioni.categorie.find((c) => c.nome === nome)?.parole ?? []
  const [testoNome, setNome] = useState(nome)
  const [testoParole, setParole] = useState(vecchie.join(', '))
  const [err, setErr] = useState('')
  const invio = useRef(false)
  const nomi = nomiDi(impostazioni, k)
  const fissa = k === 'categoria' && nome === 'Altro'
  const conLimite = k === 'categoria' && Object.keys(impostazioni.budget?.perCategoria ?? {}).includes(nome)

  const nuove = testoParole.split(',').map((p) => p.trim()).filter((p, i, l) => p && l.findIndex((x) => stessoNome(x, p)) === i)
  const doppie = k === 'categoria' ? nuove.filter((p) => impostazioni.categorie.some((c) => c.nome !== nome && [c.nome, ...c.parole].some((q) => stessoNome(p, q)))) : []

  // una sola scrittura alla volta; il foglio si chiude solo se è riuscita
  const scrivi = async (op: () => Promise<boolean>, fatto: string) => {
    if (invio.current) return
    invio.current = true
    const ok = await op()
    invio.current = false
    if (!ok) return setErr('Salvataggio non riuscito, riprova')
    onClose()
    mostra({ testo: fatto })
  }
  const salva = (e: React.FormEvent) => {
    e.preventDefault()
    const n = testoNome.trim()
    if (!n) return setErr('Il nome non può essere vuoto')
    if (nomi.some((x) => x !== nome && stessoNome(x, n))) return setErr(`"${n}" esiste già`)
    const conParole = (i: Imp): Imp => (k === 'metodo' ? i : { ...i, categorie: i.categorie.map((c) => (c.nome === nome ? { ...c, parole: nuove } : c)) })
    if (n === nome && nuove.join() === vecchie.join()) return onClose()
    // entrambe rileggono il DB: non si perde ciò che è stato scritto da un'altra scheda
    scrivi(
      () => (n === nome ? modImp(conParole) : trasforma((d) => rinominaVoce({ ...d, impostazioni: conParole(d.impostazioni) }, k, nome, n))),
      n === nome ? 'Parole chiave salvate' : `${k === 'metodo' ? 'Rinominato' : 'Rinominata'} in "${n}"${usi ? `, anche in ${quanti(usi, 'movimento', 'movimenti')}` : ''}`,
    )
  }
  const elimina = () => {
    const perde = [vecchie.length && 'le sue parole chiave', conLimite && 'il suo budget'].filter(Boolean).join(' e ')
    if (k === 'categoria' && perde && !confirm(`Eliminare la categoria "${nome}" con ${perde}?`)) return
    scrivi(() => modImp((i) => (k === 'metodo' ? { ...i, metodi: i.metodi.filter((x) => x !== nome) } : senzaCategoria(i, nome))), `"${nome}" ${k === 'metodo' ? 'eliminato' : 'eliminata'}`)
  }
  const blocco = fissa
    ? '"Altro" raccoglie i movimenti senza categoria: non si può rinominare né eliminare.'
    : usi
      ? `In uso in ${quanti(usi, 'movimento', 'movimenti')}: non si può eliminare.`
      : nomi.length < 2 ? 'È l\'unico rimasto: non si può eliminare.' : ''

  return (
    <Sheet
      aperto
      titolo={k === 'metodo' ? 'Modifica metodo' : 'Modifica categoria'}
      onClose={onClose}
      piede={<>{!blocco && <button type="button" className="sec imp-elimina" onClick={elimina}>Elimina</button>}<button type="submit" form="imp-voce">Salva</button></>}
    >
      <form id="imp-voce" className="imp-voce" onSubmit={salva}>
        <label>Nome<input value={testoNome} readOnly={fissa} onChange={(e) => (setNome(e.target.value), setErr(''))} autoComplete="off" aria-invalid={!!err || undefined} aria-describedby={err ? 'err-voce' : undefined} /></label>
        {k === 'categoria' && <label>Parole chiave, separate da virgola<textarea rows={3} value={testoParole} onChange={(e) => setParole(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), e.currentTarget.form!.requestSubmit())} autoCapitalize="none" /></label>}
        <p className="imp-doppie" role="status">{doppie.length > 0 && `Attenzione: "${doppie.join('", "')}" vale già per un'altra categoria. Nell'inserimento rapido vince la prima della lista.`}</p>
        {err && <p id="err-voce" className="err" role="alert">{err}</p>}
        {blocco && <p className="imp-testo">{blocco}</p>}
      </form>
    </Sheet>
  )
}

function Informazioni() {
  const { dati } = useStore()
  const [protetti, setProtetti] = useState<boolean>()
  useEffect(() => {
    navigator.storage?.persisted?.().then(setProtetti, () => {})
  }, [])
  return (
    <>
      <dl className="imp-info">
        <div><dt>Versione</dt><dd>{version}</dd></div>
        <div><dt>Movimenti</dt><dd>{dati.movimenti.length}</dd></div>
        <div><dt>Giorni con una nota</dt><dd>{Object.keys(dati.note).length}</dd></div>
        <div><dt>Memoria protetta</dt><dd>{protetti === undefined ? 'non si sa' : protetti ? 'sì' : 'no'}</dd></div>
      </dl>
      <p className="imp-testo">I dati stanno solo su questo dispositivo, in questo browser. {protetti ? 'Il browser non li cancella da solo, ma' : 'Se manca spazio il browser potrebbe cancellarli:'} fai un backup ogni tanto.</p>
    </>
  )
}
