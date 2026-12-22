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
  /** Cambia sezione e aggiunge una voce alla cronologia (il tasto Indietro torna qui). Se il foglio è aperto lo chiude. */
  vai(s: Sezione): void
  giorno: string
  setGiorno: Imposta<string>
  mese: string // YYYY-MM
  setMese: Imposta<string>
  anno: number
  setAnno: Imposta<number>
  vista: VistaCalendario
  setVista: Imposta<VistaCalendario>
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

const daCronologia = (): Sezione => SEZIONI.find((s) => s === history.state?.sezione) ?? 'Oggi'

export function StatoProvider({ children }: { children: ReactNode }) {
  const [sezione, mostra] = useState(daCronologia)
  const [giorno, setGiorno] = useState(oggi)
  const [mese, setMese] = useState(() => oggi().slice(0, 7))
  const [anno, setAnno] = useState(() => +oggi().slice(0, 4))
  const [vista, setVista] = useState<VistaCalendario>('mese')
  const [filtro, setFiltro] = useState<Filtro>({})
  const [periodo, setPeriodo] = useState<Periodo>(() => ({ tipo: 'mese', mese: oggi().slice(0, 7), anno: +oggi().slice(0, 4), da: `${oggi().slice(0, 7)}-01`, a: oggi() }))
  const [bozza, setBozza] = useState('')
  const [foglio, setFoglio] = useState<Partial<Movimento> | null>(null)

  useEffect(() => {
    history.scrollRestoration = 'manual' // a ogni cambio di sezione si riparte dall'alto
    const indietro = () => (setFoglio(null), mostra(daCronologia()))
    window.addEventListener('popstate', indietro)
    return () => window.removeEventListener('popstate', indietro)
  }, [])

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

  const vai = (s: Sezione) => {
    if (foglio) history.replaceState({ sezione: s }, '') // la voce del foglio diventa quella della nuova sezione
    else if (s !== sezione) history.pushState({ sezione: s }, '')
    setFoglio(null)
    mostra(s)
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
    <Ctx.Provider value={{ sezione, vai, giorno, setGiorno, mese, setMese, anno, setAnno, vista, setVista, filtro, setFiltro, periodo, setPeriodo, bozza, setBozza, foglio, apriFoglio, chiudiFoglio }}>
      {children}
    </Ctx.Provider>
  )
}
