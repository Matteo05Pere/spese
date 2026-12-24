import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { version } from '../../package.json'
import { fromCsv, fromJson, stessoNome, toCsv, toJson, unisciCsv } from '../backup'
import { scriviBozza, giorniConBozza } from '../bozze'
import { cloud } from '../cloud-app'
import { Cloud } from '../components/Cloud'
import { aggiungiVoce, conBudget, eliminaVoce, nomiDi, rinominaVoce, type Voce as Chiave } from '../budget'
import { IconaCategoria } from '../components/IconaCategoria'
import { Icona, Marchio, type NomeIcona } from '../components/Icone'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/Toast'
import { giorniTra, oggi } from '../date'
import { euro } from '../format'
import { aCentesimiModulo } from '../money'
import { serveBackup, ultimoBackup } from '../promemoria'
import { scarica } from '../scarica'
import { useFoglioConVoce } from '../stato'
import { useRinomina, useStore } from '../store'
import { leggiTema, scegliTema, TEMI, type Tema as NomeTema } from '../tema'
import type { Dati, Movimento } from '../types'

const quanti = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`

export function Impostazioni() {
  const { impostazioni } = useStore().dati
  const b = impostazioni.budget
  const conLimite = Object.keys(b?.perCategoria ?? {}).filter((c) => nomiDi(impostazioni, 'categoria').includes(c)).length
  const statoBudget = [b?.totale && `${euro(b.totale)} al mese`, conLimite && quanti(conLimite, 'categoria', 'categorie')].filter(Boolean).join(' · ')
  return (
    <div className="colonne">
      <div className="lato"><Backup /><Cloud /></div>
      <div>
        <div className="riquadro imp-gruppo">
          <Sezione icona="obiettivo" titolo="Budget" stato={statoBudget || 'Nessuno'}><FormBudget /></Sezione>
          <Sezione icona="etichetta" titolo="Categorie" stato={String(impostazioni.categorie.length)}><Elenco k="categoria" /></Sezione>
          <Sezione icona="carta" titolo="Metodi di pagamento" stato={String(impostazioni.metodi.length)}><Elenco k="metodo" /></Sezione>
        </div>
        <Tema />
        <Informazioni />
      </div>
    </div>
  )
}

/** Riga di impostazione: si apre sul posto. Il contenuto resta montato, quindi ciò che si è scritto non si perde chiudendola. */
function Sezione({ icona, titolo, stato, children }: { icona: NomeIcona; titolo: string; stato: string; children: ReactNode }) {
  return (
    <details className="imp-sez">
      <summary><span className="tondo"><Icona nome={icona} dim={20} /></span><span className="imp-riga"><h2>{titolo}</h2><span>{stato}</span><Icona nome="destra" dim={18} /></span></summary>
      <div className="imp-dentro">{children}</div>
    </details>
  )
}

// L'anteprima mostra i due temi insieme, qualunque sia quello attivo: per questo ha i colori scritti qui (pagina, scheda, righe) e non i token.
const ANTEPRIMA = { chiaro: ['#f3f4f7', '#ffffff', '#c3c7d1'], scuro: ['#0f1116', '#272b36', '#5f6676'] }
function Pagina({ di }: { di: 'chiaro' | 'scuro' }) {
  const [pagina, scheda, riga] = ANTEPRIMA[di]
  return (
    <>
      <rect width="84" height="60" fill={pagina} />
      <rect x="10" y="9" width="64" height="20" rx="6" fill="#2436d9" /><path d="M17 19h20" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="10" y="34" width="64" height="40" rx="6" fill={scheda} /><path d="M17 43h26M17 52h18M62 43h5M60 52h7" stroke={riga} strokeWidth="3" strokeLinecap="round" />
    </>
  )
}

function Tema() {
  const [tema, setTema] = useState<NomeTema>(leggiTema)
  const meta = useId()
  return (
    <section>
      <header className="titolo-sezione"><h2>Tema</h2></header>
      <div className="card imp-temi" role="radiogroup" aria-label="Tema">
        {TEMI.map(([t, nome]) => (
          <label key={t}>
            <input type="radio" name="imp-tema" className="sr-only" checked={t === tema} onChange={() => (scegliTema(t), setTema(t))} />
            <svg viewBox="0 0 84 60" aria-hidden="true">
              <Pagina di={t === 'scuro' ? 'scuro' : 'chiaro'} />
              {t === 'auto' && <><clipPath id={meta}><path d="M52 0H84V60H32z" /></clipPath><g clipPath={`url(#${meta})`}><Pagina di="scuro" /></g></>}
            </svg>
            <span>{nome}</span>
          </label>
        ))}
      </div>
      <p className="imp-testo imp-nota">Automatico segue il tema del dispositivo. La scelta vale solo qui e non entra nel backup.</p>
    </section>
  )
}

function Backup() {
  const { dati, trasforma, leggiFresco, backupFatto } = useStore()
  const { mostra } = useToast()
  const json = useRef<HTMLInputElement>(null)
  const csv = useRef<HTMLInputElement>(null)
  const ultimo = ultimoBackup()
  const giorni = ultimo ? Math.max(0, giorniTra(ultimo, oggi()) - 1) : null
  const serve = serveBackup(dati)

  // si esporta sempre ciò che c'è nel DB, non la copia a schermo: un'altra scheda può aver scritto
  const esporta = async (tipo: 'json' | 'csv') => {
    try {
      const d = await leggiFresco()
      if (!d) throw new Error('dati non leggibili')
      if (tipo === 'json') scarica(`spese-${oggi()}.json`, toJson(d), 'application/json'), backupFatto()
      else scarica(`spese-${oggi()}.csv`, toCsv(d.movimenti), 'text/csv')
      mostra({ testo: `${tipo === 'json' ? 'Backup' : 'CSV'} creato: controlla i download` }) // il browser non dice se il file è arrivato davvero
    } catch (e) {
      mostra({ testo: `Esportazione non riuscita: ${(e as Error).message}`, durata: 10000 })
    }
  }
  const ripristina = async (testo: string) => {
    const d: Dati = fromJson(testo)
    if (!confirm(`Questo SOSTITUISCE tutti i dati attuali con quelli del file (${quanti(d.movimenti.length, 'movimento', 'movimenti')}).${cloud.stato().ultima ? ' Vale anche per il cloud e gli altri dispositivi.' : ''} Continuare?`)) return
    const ok = await trasforma(() => d)
    if (ok) giorniConBozza().forEach((g) => scriviBozza(g, null)) // una nota rimasta in sospeso non deve sovrascrivere quelle ripristinate
    mostra({ testo: ok ? 'Backup ripristinato' : "Ripristino non riuscito: i dati attuali sono rimasti com'erano" })
  }
  const aggiungiCsv = async (testo: string) => {
    const nuovi = fromCsv(testo)
    if (!nuovi.length) throw new Error('il CSV non contiene movimenti')
    const chiave = (m: Movimento) => [m.data, m.importo, m.tipo, m.metodo, m.categoria, m.nota].join('|')
    const d = (await leggiFresco()) ?? dati
    const esistenti = new Set(d.movimenti.map(chiave))
    // confronto dopo aver ricondotto i nomi a quelli esistenti: "carta" nel file è la "Carta" già salvata
    const doppi = unisciCsv(d, nuovi).movimenti.slice(d.movimenti.length).filter((m) => esistenti.has(chiave(m))).length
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
    <section aria-labelledby="imp-backup">
      <div className="card-eroe imp-backup">
        <h2 id="imp-backup">Ultimo backup</h2>
        <p><b className="num-eroe">{giorni === null ? 'Mai' : giorni === 0 ? 'Oggi' : giorni === 1 ? 'Ieri' : `${giorni} giorni fa`}</b></p>
        {serve && <p className="imp-avviso"><b>È il momento di farne uno.</b> Se perdi il telefono o svuoti il browser, i dati si perdono.</p>}
        <div className="imp-azioni">
          <button type="button" className="imp-esporta" onClick={() => esporta('json')}>Fai il backup</button>
          <button type="button" onClick={() => json.current!.click()}>Ripristina</button>
          <button type="button" onClick={() => esporta('csv')}>Esporta CSV</button>
          <button type="button" onClick={() => csv.current!.click()}>Aggiungi CSV</button>
        </div>
      </div>
      <p className="imp-testo imp-nota">Il backup (file JSON) contiene tutto; ripristinarlo sostituisce i dati attuali. Il CSV serve per Excel e contiene solo i movimenti, senza diario, budget e “saldato”: non sostituisce il backup.</p>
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
  // un importo scritto e non ancora salvato segue la categoria rinominata
  useRinomina(({ k, da, a }) => k === 'categoria' && setModifiche((m) => new Map([...m].map(([c, v]) => [c === da ? a : c, v]))))
  const { totale, perCategoria } = impostazioni.budget ?? {}
  const salvati = new Map(Object.entries(perCategoria ?? {}))
  if (totale) salvati.set(TOTALE, totale)
  const chiavi = [TOTALE, ...impostazioni.categorie.map((c) => c.nome)]
  const testo = (k: string) => modifiche.get(k) ?? (salvati.get(k) ? (salvati.get(k)! / 100).toFixed(2).replace('.', ',') : '')

  const salva = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modifiche.size) return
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
      <label className="imp-totale"><span>Totale al mese (€)</span>{campo(TOTALE)}</label>
      <h3>Per categoria (€)</h3>
      <ul className="imp-budget">
        {chiavi.slice(1).map((k) => <li key={k}><label><IconaCategoria nome={k} /><span>{k}</span>{campo(k)}</label></li>)}
      </ul>
      {errori.length > 0 && <p id="err-budget" className="err" role="alert">Importo non valido (es. 250 oppure 1.234,56)</p>}
      <button type="submit" aria-disabled={!modifiche.size}>Salva budget</button>
    </form>
  )
}

function Elenco({ k }: { k: Chiave }) {
  const { dati, trasforma } = useStore()
  const { mostra } = useToast()
  const [nuovo, setNuovo] = useState('')
  const [doppio, setDoppio] = useState('') // errore sotto il campo: nome già usato
  const { aperto: aperta, apri, chiudi } = useFoglioConVoce<string>()
  const invio = useRef(false)
  const nomi = nomiDi(dati.impostazioni, k)
  const usi = (nome: string) => dati.movimenti.filter((m) => m[k] === nome).length

  const aggiungi = async (e: React.FormEvent) => {
    e.preventDefault()
    const nome = nuovo.trim()
    if (!nome) return
    if (invio.current) return
    invio.current = true
    let fatto = false // il controllo sta nella transazione: vale anche per un'altra scheda
    const ok = await trasforma((d) => {
      const n = aggiungiVoce(d, k, nome)
      fatto = n !== d
      return n
    })
    invio.current = false
    if (!ok) return
    if (!fatto) return setDoppio(`"${nome}" esiste già`)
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
            <button type="button" onClick={() => apri(nome)}>
              {k === 'categoria' ? <IconaCategoria nome={nome} /> : <span className="tondo"><Icona nome={stessoNome(nome, 'Contanti') ? 'contanti' : 'carta'} dim={20} /></span>}
              <span>{nome}<small>{[k === 'categoria' && quanti(dati.impostazioni.categorie[i].parole.length, 'parola chiave', 'parole chiave'), quanti(usi(nome), 'movimento', 'movimenti')].filter(Boolean).join(' · ')}</small></span>
              <Icona nome="destra" dim={18} />
            </button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={aggiungi}>
        <input value={nuovo} onChange={(e) => (setNuovo(e.target.value), setDoppio(''))} aria-invalid={!!doppio || undefined} aria-describedby={doppio ? `err-nuovo-${k}` : undefined} placeholder={etichetta} aria-label={etichetta} autoComplete="off" /><button type="submit" className="sec">Aggiungi</button>
      </form>
      {doppio && <p id={`err-nuovo-${k}`} className="err" role="alert">{doppio}</p>}
      {aperta !== null && <FoglioVoce k={k} nome={aperta} usi={usi(aperta)} onClose={chiudi} />}
    </>
  )
}

function FoglioVoce({ k, nome, usi, onClose }: { k: Chiave; nome: string; usi: number; onClose: () => void }) {
  const { dati: { impostazioni }, trasforma } = useStore()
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
  // `fn` ricontrolla sui dati riletti e restituisce `d` stesso se la modifica non è più possibile
  const scrivi = async (fn: (d: Dati) => Dati, fatto: string, rinomina?: { k: Chiave; da: string; a: string }) => {
    if (invio.current) return
    invio.current = true
    let cambiato = false
    const ok = await trasforma((d) => {
      const n = fn(d)
      cambiato = n !== d
      return n
    }, rinomina)
    invio.current = false
    if (!ok) return setErr('Salvataggio non riuscito, riprova')
    if (!cambiato) return setErr('Non è più possibile: i dati sono cambiati in un’altra scheda. Chiudi e riprova.')
    onClose()
    mostra({ testo: fatto })
  }
  const salva = (e: React.FormEvent) => {
    e.preventDefault()
    const n = testoNome.trim()
    if (!n) return setErr('Il nome non può essere vuoto')
    if (nomi.some((x) => x !== nome && stessoNome(x, n))) return setErr(`"${n}" esiste già`)
    if (n === nome && nuove.join() === vecchie.join()) return onClose()
    scrivi(
      (d) => {
        const r = rinominaVoce(d, k, nome, n)
        return r === d || k === 'metodo' ? r : { ...r, impostazioni: { ...r.impostazioni, categorie: r.impostazioni.categorie.map((c) => (c.nome === n ? { ...c, parole: nuove } : c)) } }
      },
      n === nome ? 'Parole chiave salvate' : `${k === 'metodo' ? 'Rinominato' : 'Rinominata'} in "${n}"${usi ? `, anche in ${quanti(usi, 'movimento', 'movimenti')}` : ''}`,
      n === nome ? undefined : { k, da: nome, a: n },
    )
  }
  const elimina = () => {
    const perde = [vecchie.length && 'le sue parole chiave', conLimite && 'il suo budget'].filter(Boolean).join(' e ')
    if (k === 'categoria' && perde && !confirm(`Eliminare la categoria "${nome}" con ${perde}?`)) return
    scrivi((d) => eliminaVoce(d, k, nome), `"${nome}" ${k === 'metodo' ? 'eliminato' : 'eliminata'}`)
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
      sporco={testoNome !== nome || testoParole !== vecchie.join(', ')}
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
    <section>
      <header className="titolo-sezione"><h2>Informazioni</h2></header>
      <div className="card imp-info">
        <p className="imp-marchio"><Marchio /><span><b>Spese</b> <small>Versione {version}</small></span></p>
        <dl>
          <div><dt>Movimenti</dt><dd>{dati.movimenti.length}</dd></div>
          <div><dt>Giorni con una nota</dt><dd>{Object.keys(dati.note).length}</dd></div>
          <div><dt>Memoria protetta</dt><dd>{protetti === undefined ? 'non si sa' : protetti ? 'sì' : 'no'}</dd></div>
        </dl>
      </div>
      <p className="imp-testo imp-nota">I dati stanno in questo browser e, se hai fatto l’accesso, anche nel cloud. {protetti ? 'Il browser non li cancella da solo, ma' : 'Se manca spazio il browser potrebbe cancellarli:'} fai un backup ogni tanto.</p>
    </section>
  )
}
