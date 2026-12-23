import { startTransition, useMemo, useRef, useState } from 'react'
import { toCsv } from '../backup'
import { cercatore, filtra, norm, paroleCercate, totali, type Filtro } from '../calc'
import { dateInvertite, Filtri, filtriAttivi } from '../components/Filtri'
import { Icona, Portafoglio } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { Segmenti } from '../components/Segmenti'
import { useToast } from '../components/Toast'
import { oggi } from '../date'
import { intestazioneGiorno } from '../format'
import { fuocoSuNuovo, fuocoTitolo } from '../fuoco'
import { ordina } from '../ordina'
import { scarica } from '../scarica'
import { useStato, type VistaMovimenti } from '../stato'
import { useStore } from '../store'
import { Lavoro } from './Lavoro'
import type { Movimento } from '../types'

const GIORNI = 31 // giorni con movimenti mostrati per volta: un mese intero ci sta tutto
const NOTE = 3 // giorni del diario mostrati prima di "Mostra tutti"

/** I primi `n` giorni di una lista già ordinata per data, sempre interi. */
export function primiGiorni(ordinati: Movimento[], n: number): { mostrati: Movimento[]; restanti: number } {
  const giorni = [...new Set(ordinati.map((m) => m.data))]
  const visti = new Set(giorni.slice(0, n))
  return { mostrati: ordinati.filter((m) => visti.has(m.data)), restanti: Math.max(0, giorni.length - n) }
}

/** Giorni la cui nota contiene il testo cercato, dal più recente. Vale il periodo; categoria, metodo e tipo il diario non li ha. */
export function cercaDiario(note: Record<string, string>, f: Filtro): string[] {
  if (!f.testo?.trim()) return []
  const trova = cercatore(f.testo)
  return Object.keys(note).filter((g) => (!f.da || g >= f.da) && (!f.a || g <= f.a) && trova(note[g], g)).sort().reverse()
}

/** Estratto attorno alla prima corrispondenza: [prima, trovato, dopo]. Ignora maiuscole e accenti come la ricerca. */
export function evidenzia(nota: string, testo: string): [string, string, string] {
  let piatto = ''
  const pos: number[] = [] // carattere di `piatto` -> posizione in `nota`
  for (let i = 0; i < nota.length; i++) for (const c of norm(nota[i])) (piatto += c), pos.push(i)
  // la prima parola cercata che apre una parola della nota; con soli simboli, il testo così com'è
  const parole = paroleCercate(testo)
  const trovate = (parole.length ? parole : [norm(testo.trim())]).filter(Boolean).map((t) => ({ t, i: parole.length ? piatto.search(new RegExp(`(?<![\\p{L}\\p{N}])${t}`, 'u')) : piatto.indexOf(t) }))
  const { t, i } = trovate.filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)[0] ?? { t: '', i: -1 }
  if (i < 0) return [nota, '', '']
  const da = pos[i], a = pos[i + t.length] ?? nota.length
  const inizio = da > 60 ? da - 40 : 0, fine = nota.length > a + 120 ? a + 100 : nota.length
  return [(inizio ? '…' : '') + nota.slice(inizio, da), nota.slice(da, a), nota.slice(a, fine) + (fine < nota.length ? '…' : '')]
}

export const nomeCsv = (f: Filtro) =>
  `spese_${f.da && f.a ? (f.da === f.a ? f.da : `${f.da}_${f.a}`) : f.da ? `dal-${f.da}` : f.a ? `fino-al-${f.a}` : 'tutto'}.csv`

const quanti = (n: number) => `${n} ${n === 1 ? 'movimento' : 'movimenti'}`

export function Movimenti() {
  const { vistaMov, setVistaMov } = useStato()
  return (
    <>
      <div className="lav-selettore">
        <Segmenti<VistaMovimenti> etichetta="Vista" valori={[['movimenti', 'Movimenti'], ['lavoro', 'Lavoro']]} valore={vistaMov} onCambia={setVistaMov} />
      </div>
      {vistaMov === 'lavoro' ? <Lavoro /> : <Elenco />}
    </>
  )
}

function Elenco() {
  const { dati, leggiFresco } = useStore()
  const { filtro, setFiltro, setGiorno, vai, apriFoglio } = useStato()
  const { mostra } = useToast()
  const [testo, setTesto] = useState(filtro.testo ?? '') // il campo risponde subito, i risultati seguono
  const [aperto, setAperto] = useState(false)
  const [pagina, setPagina] = useState({ filtro, giorni: GIORNI, note: NOTE })
  const { giorni, note } = pagina.filtro === filtro ? pagina : { giorni: GIORNI, note: NOTE } // filtro nuovo: si riparte
  const pulsante = useRef<HTMLButtonElement>(null)
  const risultati = useRef<HTMLHeadingElement>(null)

  const res = useMemo(() => ordina(filtra(dati.movimenti, filtro)), [dati.movimenti, filtro])
  const { mostrati, restanti } = useMemo(() => primiGiorni(res, giorni), [res, giorni])
  const diario = useMemo(() => cercaDiario(dati.note, filtro), [dati.note, filtro])

  const corrente = { ...filtro, testo }
  const attivi = filtriAttivi(corrente, oggi())
  const nelPannello = attivi.length - (testo.trim() ? 1 : 0)
  const cambia = (f: Filtro) => (setTesto(f.testo ?? ''), setFiltro(f))
  const togli = (f: Filtro) => (cambia(f), fuocoTitolo()) // il pulsante col focus sparisce
  const cerca = (t: string) => {
    setTesto(t)
    startTransition(() => setFiltro((f) => ({ ...f, testo: t })))
  }
  const altri = () => {
    const mostra = () => setPagina({ filtro, note, giorni: giorni + GIORNI })
    if (restanti > GIORNI) mostra()
    else fuocoSuNuovo(mostra, '.gruppo li:first-child button', giorni) // era l'ultima pagina: il pulsante sparisce
  }
  const esporta = async () => {
    const d = await leggiFresco() // non la copia a schermo: un'altra scheda può aver scritto
    if (!d) return mostra({ testo: 'Esportazione non riuscita: dati non leggibili' })
    const nome = nomeCsv(filtro), righe = filtra(d.movimenti, filtro)
    scarica(nome, toCsv(righe), 'text/csv')
    mostra({ testo: `${righe.length === 1 ? 'Esportato' : 'Esportati'} ${quanti(righe.length)} in ${nome}` })
  }

  if (!dati.movimenti.length && !Object.keys(dati.note).length)
    return (
      <div className="stato-vuoto">
        <Portafoglio />
        <p><b>Ancora nessun movimento</b></p>
        <p>Qui potrai cercare e filtrare tutte le tue spese.</p>
        <button onClick={() => apriFoglio()}>Aggiungi il primo</button>
      </div>
    )
  return (
    <div className="mov">
      <div className="mov-cerca">
        <h2 className="sr-only">Ricerca e filtri</h2>
        <form className="mov-barra" role="search" onSubmit={(e) => (e.preventDefault(), risultati.current?.focus({ preventScroll: true }))}>
          <Icona nome="cerca" dim={22} />
          <input type="search" enterKeyHint="search" aria-label="Cerca" placeholder="Nota, categoria o diario" value={testo} onChange={(e) => cerca(e.target.value)} />
        </form>
        <div className={`mov-attivi${attivi.length ? '' : ' mov-soli'}`}>
          <button ref={pulsante} type="button" className="sec mov-apri" aria-expanded={aperto} aria-controls="mov-pannello" onClick={() => setAperto(!aperto)}>
            <Icona nome="filtri" dim={20} />Filtri{nelPannello > 0 && <> <span className="mov-badge">{nelPannello}</span></>}
          </button>
          {attivi.length > 0 && <div className="chips" role="group" aria-label="Filtri attivi">
            {attivi.map((x) => (
              <button key={x.testo} className="chip" aria-label={`Togli il filtro ${x.testo}`} onClick={() => togli(x.senza)}>{x.testo}<Icona nome="chiudi" dim={16} /></button>
            ))}
            <button className="link" onClick={() => togli({})}>Azzera</button>
          </div>}
        </div>
      </div>
      <div id="mov-pannello" className={aperto ? '' : 'mov-chiuso'}>
        <Filtri filtro={corrente} onCambia={cambia} />
        <button className="mov-vedi" onClick={() => (setAperto(false), pulsante.current?.focus())}>Vedi {quanti(res.length)}</button>
      </div>
      {res.length > 0 && <div className="mov-riepilogo"><RiquadroTotali t={totali(res)} titolo={quanti(res.length)} /></div>}
      <div className="mov-elenco">
        <h2 ref={risultati} tabIndex={-1} className="sr-only">Risultati</h2>
        <p className="sr-only" role="status">{quanti(res.length)}{diario.length > 0 && `, ${diario.length} nel diario`}</p>
        {diario.length > 0 && (
          <section aria-labelledby="mov-diario">
            <header className="titolo-sezione"><h3 id="mov-diario">Nel diario</h3><span>{diario.length === 1 ? '1 giorno' : `${diario.length} giorni`}</span></header>
            <ul className="lista riquadro mov-diario">
              {diario.slice(0, note).map((g) => {
                const [prima, trovato, dopo] = evidenzia(dati.note[g], filtro.testo ?? '')
                return (
                  <li key={g}>
                    <button className="riga" onClick={() => (setGiorno(g), vai('Oggi'))}>
                      <span className="tondo"><Icona nome="matita" dim={18} /></span>
                      <span className="riga-corpo"><span className="riga-testo"><small>{intestazioneGiorno(g)}</small> {prima}<mark>{trovato}</mark>{dopo}</span></span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {diario.length > note && <button className="link" onClick={() => fuocoSuNuovo(() => setPagina({ filtro, giorni, note: Infinity }), '.mov-diario button', note)}>Mostra tutti i {diario.length} giorni del diario</button>}
          </section>
        )}
        {res.length > 0 ? (
          <>
            <ListaMovimenti movs={mostrati} gruppi />
            {restanti > 0 && <button className="sec mov-altri" onClick={altri}>Mostra altri giorni ({restanti})</button>}
            <button className="link mov-csv" onClick={esporta}>Esporta {quanti(res.length)} in CSV</button>
          </>
        ) : (
          <div className="stato-vuoto">
            <Portafoglio />
            <p><b>{attivi.length ? 'Nessun movimento trovato' : 'Ancora nessun movimento'}</b></p>
            {attivi.length > 0 && <p>{dateInvertite(filtro) ? 'La data “Dal” è dopo “Al”: correggine una.' : 'Cambia la ricerca o togli qualche filtro.'}</p>}
            {attivi.length > 0 && <button className="sec" onClick={() => togli({})}>Azzera filtri</button>}
          </div>
        )}
      </div>
    </div>
  )
}
