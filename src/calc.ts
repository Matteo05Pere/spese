import { giorniTra, MESI } from './date'
import type { Movimento } from './types'

export interface Totali {
  entrate: number
  uscite: number
  saldo: number
  investimenti: number
  daDare: number
  daAvere: number
  perMetodo: Record<string, { entrate: number; uscite: number }>
}

/** Solo entrata/uscita contano nel saldo; investimento, da_dare e da_avere restano a parte. */
export function totali(movs: Movimento[]): Totali {
  const t: Totali = { entrate: 0, uscite: 0, saldo: 0, investimenti: 0, daDare: 0, daAvere: 0, perMetodo: Object.create(null) } // senza prototipo: un metodo può chiamarsi "constructor"
  for (const m of movs) {
    if (m.tipo === 'investimento') t.investimenti += m.importo
    else if (m.tipo === 'da_dare') t.daDare += m.chiuso ? 0 : m.importo
    else if (m.tipo === 'da_avere') t.daAvere += m.importo
    else {
      const pm = (t.perMetodo[m.metodo] ??= { entrate: 0, uscite: 0 })
      if (m.tipo === 'entrata') (t.entrate += m.importo), (pm.entrate += m.importo)
      else (t.uscite += m.importo), (pm.uscite += m.importo)
    }
  }
  t.saldo = t.entrate - t.uscite
  return t
}

export function perCategoria(movs: Movimento[]): { categoria: string; totale: number }[] {
  const mp = new Map<string, number>()
  for (const m of movs) if (m.tipo === 'uscita') mp.set(m.categoria, (mp.get(m.categoria) ?? 0) + m.importo)
  return [...mp].map(([categoria, totale]) => ({ categoria, totale })).sort((a, b) => b.totale - a.totale)
}

export const perGiorno = (movs: Movimento[]) => groupBy(movs, (m) => m.data)
export const perMese = (movs: Movimento[]) => groupBy(movs, (m) => m.data.slice(0, 7))

function groupBy(movs: Movimento[], key: (m: Movimento) => string) {
  const r: Record<string, Movimento[]> = {}
  for (const m of movs) (r[key(m)] ??= []).push(m)
  return r
}

export const topSpese = (movs: Movimento[], n = 10) =>
  movs.filter((m) => m.tipo === 'uscita').sort((a, b) => b.importo - a.importo).slice(0, n)

/** Media delle uscite sui giorni del periodo [da, a] (giorni senza movimenti inclusi). */
export const mediaGiornaliera = (movs: Movimento[], da: string, a: string) => {
  const g = giorniTra(da, a)
  return g > 0 ? Math.round(totali(movs).uscite / g) : 0
}

/** Giorni del periodo [da, a] senza nessuna uscita. */
export function giorniAZero(movs: Movimento[], da: string, a: string) {
  const conUscite = new Set(movs.filter((m) => m.tipo === 'uscita').map((m) => m.data))
  const g = giorniTra(da, a)
  return Math.max(0, g - [...conUscite].filter((d) => d >= da && d <= a).length)
}

export interface Filtro {
  da?: string
  a?: string
  categoria?: string // una sola: comoda per chi arriva da un'altra schermata
  categorie?: string[] // si somma a `categoria`: basta che il movimento sia in una delle due
  metodo?: string
  tipo?: string
  aperti?: boolean // solo i "da dare" non ancora saldati
  testo?: string
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export { norm }

/** Le categorie scelte, da `categoria` e `categorie` insieme. Vuoto = tutte. */
export const categorieDi = (f: Filtro) => [...new Set([...(f.categorie ?? []), ...(f.categoria ? [f.categoria] : [])])]

/** Le parole di un testo, senza maiuscole, accenti e punteggiatura. Le emoji contano come parole. */
export const parole = (s: string) => norm(s).match(/[\p{L}\p{N}]+|\p{Extended_Pictographic}/gu) ?? []

const VUOTE = new Set('di a da in con su per tra fra e o il lo la i gli le l un uno una d del dello della dei degli delle dell al allo alla ai agli alle all dal dallo dalla dai dagli dalle dall nel nello nella nei negli nelle nell sul sullo sulla sui sugli sulle sull'.split(' '))
/** Le parole da cercare: senza quelle vuote ("benzina di marzo" = benzina, marzo), a meno che non ci sia altro. */
export function paroleCercate(ricerca: string): string[] {
  const tutte = parole(ricerca)
  const piene = tutte.filter((p) => !VUOTE.has(p))
  return piene.length ? piene : tutte
}

/** Ricerca pronta da usare su molti testi: ogni parola cercata deve essere l'inizio di una parola del testo, oppure il mese o l'anno della data. */
export function cercatore(ricerca: string): (testo: string, data: string) => boolean {
  const cercate = paroleCercate(ricerca).map((p) => {
    const mese = MESI.indexOf(p) + 1
    return { p, data: mese ? new RegExp(`-${String(mese).padStart(2, '0')}-`) : /^(19|20)\d\d$/.test(p) ? new RegExp(`^${p}`) : null }
  })
  const grezza = norm(ricerca.trim()) // solo simboli ("€"): nessuna parola, si cerca così com'è
  if (!cercate.length) return (testo) => norm(testo).includes(grezza)
  return (testo, data) => {
    const w = parole(testo)
    return cercate.every((c) => c.data?.test(data) || w.some((x) => x.startsWith(c.p)))
  }
}

export function filtra(movs: Movimento[], f: Filtro): Movimento[] {
  const trova = f.testo?.trim() ? cercatore(f.testo) : null
  const categorie = categorieDi(f)
  return movs.filter(
    (m) =>
      (!f.da || m.data >= f.da) &&
      (!f.a || m.data <= f.a) &&
      (!categorie.length || categorie.includes(m.categoria)) &&
      (!f.metodo || m.metodo === f.metodo) &&
      (!f.tipo || m.tipo === f.tipo) &&
      (!f.aperti || (m.tipo === 'da_dare' && !m.chiuso)) &&
      (!trova || trova(`${m.nota} ${m.categoria} ${m.lavoro?.nome ?? ''}`, m.data)),
  )
}
