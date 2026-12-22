import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { Periodo } from './analisi'
import type { Filtro } from './calc'
import { oggi } from './date'
import type { Movimento } from './types'

export const SEZIONI = ['Oggi', 'Calendario', 'Movimenti', 'Analisi', 'Impostazioni'] as const
export type Sezione = (typeof SEZIONI)[number]
export type VistaCalendario = 'mese' | 'anno'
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
export function daCronologia(x: any): { sezione: Sezione; calendario?: { vista: VistaCalendario; mese: string; anno: number } } {
  const sezione = SEZIONI.find((s) => s === x?.sezione) ?? 'Oggi'
  const valido = sezione === 'Calendario' && (x.vista === 'mese' || x.vista === 'anno') && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.mese) && Number.isInteger(x.anno)
  return valido ? { sezione, calendario: { vista: x.vista, mese: x.mese, anno: x.anno } } : { sezione }
}

export function StatoProvider({ children }: { children: ReactNode }) {
  const [avvio] = useState(() => daCronologia(history.state))
  const [sezione, mostra] = useState(avvio.sezione)
  const [giorno, setGiorno] = useState(oggi)
  const [mese, setMese] = useState(() => avvio.calendario?.mese ?? oggi().slice(0, 7))
  const [anno, setAnno] = useState(() => avvio.calendario?.anno ?? +oggi().slice(0, 4))
  const [vista, setVista] = useState<VistaCalendario>(avvio.calendario?.vista ?? 'mese')
  const [filtro, setFiltro] = useState<Filtro>({})
  const [periodo, setPeriodo] = useState<Periodo>(() => ({ tipo: 'mese', mese: oggi().slice(0, 7), anno: +oggi().slice(0, 4), da: `${oggi().slice(0, 7)}-01`, a: oggi() }))
  const [bozza, setBozza] = useState('')
  const [foglio, setFoglio] = useState<Partial<Movimento> | null>(null)

  useEffect(() => {
    history.scrollRestoration = 'manual' // a ogni cambio di sezione si riparte dall'alto
    const indietro = () => {
      const { sezione, calendario } = daCronologia(history.state)
      setFoglio(null)
      mostra(sezione)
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
    history.replaceState({ sezione, ...(conFoglio && { foglio: true }), ...(sezione === 'Calendario' && { vista, mese, anno }) }, '')
  }, [sezione, vista, mese, anno, conFoglio])

  // PWA lasciata aperta oltre mezzanotte: al ritorno in primo piano "oggi" si aggiorna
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
    document.addEventListener('visibilitychange', aggiorna)
    window.addEventListener('focus', aggiorna)
    return () => (document.removeEventListener('visibilitychange', aggiorna), window.removeEventListener('focus', aggiorna))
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
    setFoglio({ data: dataNuovo(sezione, vista, giorno, mese, oggi()), ...iniziale })
  }
  const chiudiFoglio = () => {
    if (!foglio) return
    setFoglio(null)
    if (history.state?.foglio) history.back()
  }

  return (
    <Ctx.Provider value={{ sezione, vai, giorno, setGiorno, mese, setMese, anno, setAnno, vista, filtro, setFiltro, periodo, setPeriodo, bozza, setBozza, foglio, apriFoglio, chiudiFoglio }}>
      {children}
    </Ctx.Provider>
  )
}
