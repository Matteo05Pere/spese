import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { Periodo } from './analisi'
import { rinominaNelFiltro, rinominaNellaBozza } from './budget'
import type { Filtro } from './calc'
import { oggi } from './date'
import { CATEGORIA_LAVORO } from './lavoro'
import { useRinomina, useStore } from './store'
import type { Movimento } from './types'

export const SEZIONI = ['Oggi', 'Calendario', 'Movimenti', 'Analisi', 'Impostazioni'] as const
export type Sezione = (typeof SEZIONI)[number]
export type VistaCalendario = 'mese' | 'anno'
export type VistaMovimenti = 'movimenti' | 'lavoro'
type Imposta<T> = Dispatch<SetStateAction<T>>

/** Stato dell'interfaccia che sopravvive al cambio di sezione (i dati veri stanno in useStore). */
interface Stato {
  sezione: Sezione
  /** Cambia sezione (o vista del Calendario) e aggiunge una voce alla cronologia: il tasto Indietro torna qui. Se il foglio è aperto lo chiude. Si può chiamare anche più tardi, per esempio da un toast. */
  vai(s: Sezione, vista?: VistaCalendario): void
  giorno: string
  setGiorno: Imposta<string>
  mese: string // YYYY-MM
  setMese: Imposta<string>
  anno: number
  setAnno: Imposta<number>
  vista: VistaCalendario // si cambia con vai('Calendario', vista)
  vistaMov: VistaMovimenti
  setVistaMov: Imposta<VistaMovimenti>
  filtro: Filtro
  setFiltro: Imposta<Filtro>
  periodo: Periodo
  setPeriodo: Imposta<Periodo>
  bozza: string // testo dell'inserimento rapido non ancora inviato
  setBozza: Imposta<string>
  /** Valori iniziali del foglio movimento, null = chiuso. */
  foglio: Partial<Movimento> | null
  /** Con un movimento: modifica. Senza `id`: nuovo; la data, se manca, è quella della vista corrente. */
  apriFoglio(iniziale?: Partial<Movimento>): void
  chiudiFoglio(): void
}

/** Lo riempie il foglio aperto (Sheet): se ci sono modifiche non salvate `trattieni` fa comparire la domanda e risponde true. */
export const foglioAperto = { trattieni: () => false }

/** Per i fogli che non passano da apriFoglio: danno anche a loro una voce di cronologia, così Indietro chiude solo il foglio. */
export function useFoglioConVoce<T>() {
  const [aperto, setAperto] = useState<T | null>(null)
  useEffect(() => {
    if (aperto === null) return
    const indietro = () => !history.state?.foglio && setAperto(null)
    window.addEventListener('popstate', indietro)
    return () => window.removeEventListener('popstate', indietro)
  }, [aperto])
  const apri = (x: T) => {
    history.pushState({ ...history.state, foglio: true }, '')
    setAperto(x)
  }
  const chiudi = () => (setAperto(null), togliVoceFoglio())
  return { aperto, apri, chiudi }
}

/** Torna indietro di una voce se quella corrente è di un foglio. Chiamarla due volte non torna indietro due volte. */
function togliVoceFoglio() {
  if (!history.state?.foglio) return
  foglioAperto.trattieni = () => false // si sta chiudendo: niente domanda
  history.replaceState({ ...history.state, foglio: undefined }, '')
  history.back()
}

const Ctx = createContext<Stato>(null as never)
export const useStato = () => useContext(Ctx)

/** Data proposta per un movimento nuovo: quella che si sta guardando, altrimenti oggi. */
export function dataNuovo(sezione: Sezione, vista: VistaCalendario, giorno: string, mese: string, oggi: string) {
  if (sezione === 'Oggi') return giorno
  if (sezione !== 'Calendario' || vista === 'anno') return oggi
  if (giorno.startsWith(mese)) return giorno
  return oggi.startsWith(mese) ? oggi : `${mese}-01`
}

/** Che cosa mostra una voce di cronologia. Il giorno non c'è apposta: tornando indietro dopo mezzanotte si scriverebbe sul giorno vecchio. */
export function daCronologia(x: any): { sezione: Sezione; lavoro?: true; calendario?: { vista: VistaCalendario; mese: string; anno: number } } {
  const sezione = SEZIONI.find((s) => s === x?.sezione) ?? 'Oggi'
  const valido = sezione === 'Calendario' && (x.vista === 'mese' || x.vista === 'anno') && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.mese) && Number.isInteger(x.anno)
  if (valido) return { sezione, calendario: { vista: x.vista, mese: x.mese, anno: x.anno } }
  return sezione === 'Movimenti' && x.vistaMov === 'lavoro' ? { sezione, lavoro: true } : { sezione }
}

export function StatoProvider({ children }: { children: ReactNode }) {
  const [avvio] = useState(() => daCronologia(history.state))
  const [sezione, mostra] = useState(avvio.sezione)
  const [giorno, setGiorno] = useState(oggi)
  const [mese, setMese] = useState(() => avvio.calendario?.mese ?? oggi().slice(0, 7))
  const [anno, setAnno] = useState(() => avvio.calendario?.anno ?? +oggi().slice(0, 4))
  const [vista, setVista] = useState<VistaCalendario>(avvio.calendario?.vista ?? 'mese')
  const [vistaMov, setVistaMov] = useState<VistaMovimenti>(avvio.lavoro ? 'lavoro' : 'movimenti')
  const { categorie } = useStore().dati.impostazioni
  const [filtro, impostaFiltro] = useState<Filtro>({})
  // chi imposta un filtro da un'altra schermata vuole vederne il risultato, non la vista Lavoro
  const setFiltro: Imposta<Filtro> = (f) => (setVistaMov('movimenti'), impostaFiltro(f))
  const [periodo, setPeriodo] = useState<Periodo>(() => ({ tipo: 'mese', mese: oggi().slice(0, 7), anno: +oggi().slice(0, 4), da: `${oggi().slice(0, 7)}-01`, a: oggi() }))
  const [bozza, setBozza] = useState('')
  const [foglio, setFoglio] = useState<Partial<Movimento> | null>(null)

  // filtro attivo e testo non inviato seguono il nome nuovo, altrimenti i movimenti sembrano spariti
  useRinomina((r) => (impostaFiltro((f) => rinominaNelFiltro(f, r)), setBozza((b) => rinominaNellaBozza(b, r))))

  useEffect(() => {
    history.scrollRestoration = 'manual' // a ogni cambio di sezione si riparte dall'alto
    togliVoceFoglio() // pagina ricaricata con il foglio aperto: senza questo il primo Indietro andrebbe a vuoto
    const indietro = () => {
      if (foglioAperto.trattieni()) return history.pushState({ ...history.state, foglio: true }, '') // si resta nel foglio, che chiede conferma
      const { sezione, calendario } = daCronologia(history.state)
      setFoglio(null)
      mostra(sezione)
      if (sezione === 'Oggi') setGiorno(oggi()) // il giorno scelto nel Calendario non deve restare su Oggi
      togliVoceFoglio() // Avanti verso un foglio già chiuso
      if (!calendario) return
      setVista(calendario.vista)
      setMese(calendario.mese)
      setAnno(calendario.anno)
    }
    window.addEventListener('popstate', indietro)
    return () => window.removeEventListener('popstate', indietro)
  }, [])
  // la voce corrente segue sempre ciò che si vede (anche il mese cambiato con le frecce); chi naviga aggiunge solo la voce nuova
  const conFoglio = !!foglio
  useEffect(() => {
    history.replaceState({ sezione, ...(conFoglio && { foglio: true }), ...(sezione === 'Calendario' && { vista, mese, anno }), ...(sezione === 'Movimenti' && { vistaMov }) }, '')
  }, [sezione, vista, mese, anno, vistaMov, conFoglio])

  // PWA lasciata aperta oltre mezzanotte: "oggi" si aggiorna allo scoccare e al ritorno in primo piano (da sospesa i timer si fermano)
  const ultimoOggi = useRef(oggi())
  useEffect(() => {
    const aggiorna = () => {
      const o = oggi(), v = ultimoOggi.current
      if (o === v) return
      ultimoOggi.current = o
      const [mo, mv, ao, av] = [o.slice(0, 7), v.slice(0, 7), +o.slice(0, 4), +v.slice(0, 4)]
      setGiorno((g) => (g === v ? o : g))
      setMese((m) => (m === mv ? mo : m))
      setAnno((a) => (a === av ? ao : a))
      setPeriodo((p) => ({ ...p, mese: p.mese === mv ? mo : p.mese, anno: p.anno === av ? ao : p.anno }))
    }
    let timer: ReturnType<typeof setTimeout>
    const aspettaMezzanotte = () => {
      const d = new Date()
      timer = setTimeout(() => (aggiorna(), aspettaMezzanotte()), new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime() + 50)
    }
    aspettaMezzanotte()
    document.addEventListener('visibilitychange', aggiorna)
    window.addEventListener('focus', aggiorna)
    return () => (clearTimeout(timer), document.removeEventListener('visibilitychange', aggiorna), window.removeEventListener('focus', aggiorna))
  }, [])

  // letto al momento della chiamata: un toast può chiamare vai() quando la sezione è già cambiata
  const attuale = useRef({ sezione, vista, foglio })
  attuale.current = { sezione, vista, foglio }
  const vai = (s: Sezione, v?: VistaCalendario) => {
    const { sezione, vista, foglio } = attuale.current
    // con il foglio aperto la sua voce diventa quella della nuova sezione
    if (!foglio && (s !== sezione || (v ?? vista) !== vista)) history.pushState({ sezione: s }, '')
    setFoglio(null)
    mostra(s)
    if (v) setVista(v)
  }
  // Il foglio ha una sua voce di cronologia: Indietro chiude prima quello
  const apriFoglio = (iniziale: Partial<Movimento> = {}) => {
    if (!foglio) history.pushState({ sezione, foglio: true }, '')
    // il + nella vista Lavoro apre il foglio già impostato
    const base: Partial<Movimento> = sezione === 'Movimenti' && vistaMov === 'lavoro' && !Object.keys(iniziale).length
      ? { tipo: 'entrata', lavoro: {}, ...(categorie.some((c) => c.nome === CATEGORIA_LAVORO) && { categoria: CATEGORIA_LAVORO }) }
      : iniziale
    setFoglio({ data: dataNuovo(sezione, vista, giorno, mese, oggi()), ...base })
  }
  // scorciatoia "Nuova spesa" (?nuovo); il parametro si toglie, così ricaricando non si riapre
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('nuovo')) return
    // rimandato: in StrictMode il doppio montaggio chiuderebbe il foglio appena aperto
    const t = setTimeout(() => {
      history.replaceState(history.state, '', location.pathname)
      apriFoglio()
    })
    return () => clearTimeout(t)
  }, [])
  const chiudiFoglio = () => {
    if (!foglio) return
    setFoglio(null)
    togliVoceFoglio()
  }

  return (
    <Ctx.Provider value={{ sezione, vai, giorno, setGiorno, mese, setMese, anno, setAnno, vista, vistaMov, setVistaMov, filtro, setFiltro, periodo, setPeriodo, bozza, setBozza, foglio, apriFoglio, chiudiFoglio }}>
      {children}
    </Ctx.Provider>
  )
}
