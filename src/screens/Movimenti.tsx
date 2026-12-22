import { startTransition, useMemo, useRef, useState } from 'react'
import { toCsv } from '../backup'
import { filtra, norm, totali, type Filtro } from '../calc'
import { dateInvertite, Filtri, filtriAttivi } from '../components/Filtri'
import { Icona } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { useToast } from '../components/Toast'
import { oggi } from '../date'
import { intestazioneGiorno } from '../format'
import { fuocoTitolo } from '../fuoco'
import { ordina } from '../ordina'
import { scarica } from '../scarica'
import { useStato } from '../stato'
import { useStore } from '../store'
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
  const t = norm(f.testo?.trim() ?? '')
  if (!t) return []
  return Object.keys(note).filter((g) => (!f.da || g >= f.da) && (!f.a || g <= f.a) && norm(note[g]).includes(t)).sort().reverse()
}

/** Estratto attorno alla prima corrispondenza: [prima, trovato, dopo]. Ignora maiuscole e accenti come la ricerca. */
export function evidenzia(nota: string, testo: string): [string, string, string] {
  const t = norm(testo.trim())
  let piatto = ''
  const pos: number[] = [] // carattere di `piatto` -> posizione in `nota`
  for (let i = 0; i < nota.length; i++) for (const c of norm(nota[i])) (piatto += c), pos.push(i)
  const i = t ? piatto.indexOf(t) : -1
  if (i < 0) return [nota, '', '']
  const da = pos[i], a = pos[i + t.length] ?? nota.length
  const inizio = da > 60 ? da - 40 : 0, fine = nota.length > a + 120 ? a + 100 : nota.length
  return [(inizio ? '…' : '') + nota.slice(inizio, da), nota.slice(da, a), nota.slice(a, fine) + (fine < nota.length ? '…' : '')]
}

export const nomeCsv = (f: Filtro) =>
  `spese_${f.da && f.a ? (f.da === f.a ? f.da : `${f.da}_${f.a}`) : f.da ? `dal-${f.da}` : f.a ? `fino-al-${f.a}` : 'tutto'}.csv`

const quanti = (n: number) => `${n} ${n === 1 ? 'movimento' : 'movimenti'}`

export function Movimenti() {
  const { dati } = useStore()
  const { filtro, setFiltro, setGiorno, vai, apriFoglio } = useStato()
  const { mostra } = useToast()
  const [testo, setTesto] = useState(filtro.testo ?? '') // il campo risponde subito, i risultati seguono
  const [aperto, setAperto] = useState(false)
  const [pagina, setPagina] = useState({ filtro, giorni: GIORNI, note: NOTE })
  const { giorni, note } = pagina.filtro === filtro ? pagina : { giorni: GIORNI, note: NOTE } // filtro nuovo: si riparte
  const pulsante = useRef<HTMLButtonElement>(null)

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
  const esporta = () => {
    const nome = nomeCsv(filtro)
    scarica(nome, toCsv(res), 'text/csv')
    mostra({ testo: `${res.length === 1 ? 'Esportato' : 'Esportati'} ${quanti(res.length)} in ${nome}` })
  }

  if (!dati.movimenti.length && !Object.keys(dati.note).length)
    return (
      <div className="card mov-vuoto">
        <p>Ancora nessun movimento. Qui potrai cercare e filtrare tutte le tue spese.</p>
        <button onClick={() => apriFoglio()}>Aggiungi il primo</button>
      </div>
    )
  return (
    <div className="colonne filtri-lato">
      <div className="lato">
        <form className="mov-barra" role="search" onSubmit={(e) => (e.preventDefault(), (document.activeElement as HTMLElement).blur())}>
          <input type="search" enterKeyHint="search" aria-label="Cerca" placeholder="Nota, categoria o diario" value={testo} onChange={(e) => cerca(e.target.value)} />
          <button ref={pulsante} type="button" className="sec mov-apri" aria-expanded={aperto} aria-controls="mov-pannello" onClick={() => setAperto(!aperto)}>
            <Icona nome="filtri" dim={20} />Filtri{nelPannello > 0 && ` (${nelPannello})`}
          </button>
        </form>
        {attivi.length > 0 && (
          <div className="chips mov-attivi" role="group" aria-label="Filtri attivi">
            {attivi.map((x) => (
              <button key={x.testo} className="chip" aria-label={`Togli il filtro ${x.testo}`} onClick={() => togli(x.senza)}>{x.testo}<Icona nome="chiudi" dim={16} /></button>
            ))}
            <button className="link" onClick={() => togli({})}>Azzera</button>
          </div>
        )}
        <div id="mov-pannello" className={aperto ? '' : 'mov-chiuso'}>
          <Filtri filtro={corrente} onCambia={cambia} />
          <button className="mov-vedi" onClick={() => (setAperto(false), pulsante.current?.focus())}>Vedi {quanti(res.length)}</button>
        </div>
      </div>
      <div>
        <p className="sr-only" role="status">{quanti(res.length)}{diario.length > 0 && `, ${diario.length} nel diario`}</p>
        {res.length > 0 && <RiquadroTotali t={totali(res)} titolo={quanti(res.length)} />}
        {diario.length > 0 && (
          <section aria-labelledby="mov-diario">
            <h3 id="mov-diario">Nel diario ({diario.length})</h3>
            <ul className="mov-diario">
              {diario.slice(0, note).map((g) => {
                const [prima, trovato, dopo] = evidenzia(dati.note[g], filtro.testo ?? '')
                return (
                  <li key={g}>
                    <button onClick={() => (setGiorno(g), vai('Oggi'))}><small>{intestazioneGiorno(g)}</small><span>{prima}<mark>{trovato}</mark>{dopo}</span></button>
                  </li>
                )
              })}
            </ul>
            {diario.length > note && <button className="link" onClick={() => setPagina({ filtro, giorni, note: Infinity })}>Mostra tutti i {diario.length} giorni del diario</button>}
          </section>
        )}
        {res.length > 0 ? (
          <>
            <button className="link mov-csv" onClick={esporta}>Esporta CSV</button>
            <ListaMovimenti movs={mostrati} gruppi />
            {restanti > 0 && <button className="sec mov-altri" onClick={() => setPagina({ filtro, note, giorni: giorni + GIORNI })}>Mostra altri giorni ({restanti})</button>}
          </>
        ) : (
          <div className="card mov-vuoto">
            <p>{dateInvertite(filtro) ? 'La data “Dal” è dopo “Al”: nessun giorno da mostrare.' : attivi.length ? 'Nessun movimento con questi filtri.' : 'Ancora nessun movimento.'}</p>
            {attivi.length > 0 && <button className="sec" onClick={() => togli({})}>Azzera filtri</button>}
          </div>
        )}
      </div>
    </div>
  )
}
