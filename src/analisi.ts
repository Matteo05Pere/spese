import { filtra, giorniAZero, mediaGiornaliera, perCategoria, perGiorno, totali, type Filtro } from './calc'
import { addGiorni, dataValida, fmtData, giorniNelMese, giorniTra, MESI, parseData } from './date'
import { euro, meseBreve } from './format'
import type { Movimento } from './types'

export type TipoPeriodo = 'settimana' | 'mese' | 'mese-scorso' | 'ultimi-30' | 'anno' | 'tutto' | 'personalizzato'
export interface Periodo {
  tipo: TipoPeriodo
  mese: string // YYYY-MM, usato da 'mese'
  anno: number // usato da 'anno'
  da: string // usati da 'personalizzato'
  a: string
}

const meseIntero = (m: string) => ({ da: `${m}-01`, a: `${m}-${giorniNelMese(+m.slice(0, 4), +m.slice(5))}` })

/** Primo e ultimo giorno del periodo, compresi. Può finire nel futuro (mese e anno in corso). */
export function intervallo(p: Periodo, oggi: string, movs: Movimento[]): { da: string; a: string } {
  const d = parseData(oggi)
  switch (p.tipo) {
    case 'settimana': {
      const da = addGiorni(oggi, -((d.getDay() + 6) % 7)) // da lunedì
      return { da, a: addGiorni(da, 6) }
    }
    case 'mese':
      return meseIntero(p.mese)
    case 'mese-scorso':
      return meseIntero(fmtData(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7))
    case 'ultimi-30':
      return { da: addGiorni(oggi, -29), a: oggi }
    case 'anno':
      return { da: `${p.anno}-01-01`, a: `${p.anno}-12-31` }
    case 'tutto':
      return movs.reduce((r, m) => ({ da: m.data < r.da ? m.data : r.da, a: m.data > r.a ? m.data : r.a }), { da: oggi, a: oggi })
    case 'personalizzato':
      return { da: p.da, a: p.a }
  }
}

// ---- Funzioni della schermata Analisi: tutte pure, `oggi` arriva sempre da fuori ----

const min = (x: string, y: string) => (x < y ? x : y)
const max = (x: string, y: string) => (x > y ? x : y)

/** "2026-01", -1 -> "2025-12" */
const spostaMese = (m: string, n: number) => fmtData(new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).slice(0, 7)

/** Data del movimento più vecchio: prima di quel giorno non ci sono dati, non "zero spese". */
export const primaData = (movs: Movimento[]): string | null => movs.reduce<string | null>((r, m) => (r && r < m.data ? r : m.data), null)

/** Il periodo prima di `p`: `fine` è la sua vera fine; `a` è il giorno pari a oggi se `p` è ancora in corso. */
export interface Precedente { da: string; a: string; fine: string }

export function periodoPrecedente(p: Periodo, oggi: string): Precedente | null {
  const { da, a } = intervallo(p, oggi, [])
  if (p.tipo === 'tutto' || da > a || da > oggi) return null
  const inCorso = oggi < a
  if (p.tipo === 'mese' || p.tipo === 'mese-scorso') {
    const pr = meseIntero(spostaMese(da.slice(0, 7), -1))
    return { da: pr.da, a: inCorso ? min(pr.a, pr.da.slice(0, 8) + oggi.slice(8)) : pr.a, fine: pr.a } // il 31 si ferma alla fine del mese più corto
  }
  if (p.tipo === 'anno') {
    const pari = `${p.anno - 1}${oggi.slice(4)}`
    const fine = `${p.anno - 1}-12-31`
    return { da: `${p.anno - 1}-01-01`, a: !inCorso ? fine : dataValida(pari) ? pari : `${p.anno - 1}-02-28`, fine }
  }
  const n = giorniTra(da, a)
  const fine = addGiorni(da, -1)
  return { da: addGiorni(da, -n), a: inCorso ? addGiorni(oggi, -n) : fine, fine }
}

/** Periodo successivo (1) o precedente (-1) della stessa lunghezza; null se non ha senso ("tutto"). */
export function spostaPeriodo(p: Periodo, passo: 1 | -1, oggi: string): Periodo | null {
  const { da, a } = intervallo(p, oggi, [])
  if (p.tipo === 'tutto' || da > a) return null
  if (p.tipo === 'mese' || p.tipo === 'mese-scorso') return { ...p, tipo: 'mese', mese: spostaMese(da.slice(0, 7), passo) }
  if (p.tipo === 'anno') return { ...p, anno: p.anno + passo }
  const n = giorniTra(da, a) * passo
  const nuovo = { ...p, da: addGiorni(da, n), a: addGiorni(a, n) }
  // tornando alla settimana (o ai 30 giorni) di oggi si riaccende il suo chip
  const rapido = (['settimana', 'ultimi-30'] as const).find((tipo) => {
    const i = intervallo({ ...p, tipo }, oggi, [])
    return i.da === nuovo.da && i.a === nuovo.a
  })
  return { ...nuovo, tipo: rapido ?? 'personalizzato' }
}

/** "dicembre", "2025", "1–22 nov", "30 nov – 6 dic"; l'anno compare solo se non è quello di oggi. */
export function testoIntervallo(da: string, a: string, oggi: string): string {
  const [m, y] = [da.slice(0, 7), da.slice(0, 4)]
  if (da === `${y}-01-01` && a === `${y}-12-31`) return y
  const intero = meseIntero(m)
  if (da === intero.da && a === intero.a) return MESI[+m.slice(5) - 1] + (y === oggi.slice(0, 4) ? '' : ` ${y}`)
  const giorno = (s: string) => `${+s.slice(8)} ${meseBreve(s, oggi)}`
  if (da === a) return giorno(a)
  if (m === a.slice(0, 7)) return `${+da.slice(8)}–${giorno(a)}`
  return `${y === a.slice(0, 4) ? giorno(da).replace(` ${y}`, '') : giorno(da)} – ${giorno(a)}` // stesso anno: scritto una volta
}

/** Media e giorni a zero dal primo giorno con dati (se cade nel periodo) e mai oltre oggi. `movs` = TUTTI i movimenti. */
export function statistiche(movs: Movimento[], da: string, a: string, oggi: string) {
  const primo = primaData(movs)
  if (!primo) return null
  const [inizio, fine] = [max(da, primo), min(a, oggi)]
  if (inizio > fine) return null
  const nel = filtra(movs, { da: inizio, a: fine })
  return { da: inizio, a: fine, giorni: giorniTra(inizio, fine), media: mediaGiornaliera(nel, inizio, fine), aZero: giorniAZero(nel, inizio, fine) }
}

/** Uscite previste a fine mese al ritmo attuale, arrotondate all'euro. `movs` = TUTTI i movimenti. null se il mese non è in corso o con meno di 7 giorni di dati. */
export function stimaFineMese(movs: Movimento[], mese: string, oggi: string): number | null {
  const { da, a } = meseIntero(mese)
  const s = statistiche(movs, da, a, oggi)
  if (oggi < da || oggi >= a || !s || s.giorni < 7) return null
  const speso = totali(filtra(movs, { da, a: oggi })).uscite
  const registrate = totali(filtra(movs, { da, a })).uscite // comprese quelle con data futura
  return Math.round(Math.max(registrate, (speso / s.giorni) * (s.giorni + giorniTra(oggi, a) - 1)) / 100) * 100
}

/** Uscite accumulate giorno per giorno: un valore per ogni giorno da `da` ad `a`. */
export function serieCumulata(movs: Movimento[], da: string, a: string): number[] {
  const g = perGiorno(movs)
  let somma = 0
  return Array.from({ length: Math.max(0, giorniTra(da, a)) }, (_, i) => (somma += totali(g[addGiorni(da, i)] ?? []).uscite))
}

/** Differenza col periodo prima; `perc` è null se prima era zero (o negativo: la % di un saldo non dice nulla). */
export const variazione = (ora: number, prima: number) => ({ delta: ora - prima, perc: prima > 0 ? Math.round(((ora - prima) / prima) * 100) : null })

/** Con che cosa si confronta: "novembre", o "novembre fino al 22" se il periodo è in corso (regola unica: a pari giorno). */
export function nomeConfronto(p: Periodo, prec: Precedente, oggi: string): string {
  const mensile = p.tipo === 'mese' || p.tipo === 'mese-scorso'
  if (prec.a === prec.fine || !(mensile || p.tipo === 'anno')) return testoIntervallo(prec.da, prec.a, oggi)
  return `${testoIntervallo(prec.da, prec.fine, oggi)} fino al ${+prec.a.slice(8)}${mensile ? '' : ` ${MESI[+prec.a.slice(5, 7) - 1]}`}`
}

/** "vs novembre fino al 22: +65%"; in euro quando la percentuale non dice nulla. */
export function testoConfronto({ delta, perc }: ReturnType<typeof variazione>, nome: string): string {
  const quanto = perc === null || Math.abs(perc) > 999 ? euro(Math.abs(delta)) : percento(Math.abs(perc))
  return `vs ${nome}: ${!delta ? 'uguale' : perc === 0 ? 'quasi uguale' : (delta > 0 ? '+' : '−') + quanto}`
}

/** Se i dati iniziano dopo gennaio di quell'anno, un confronto con l'anno intero inganna: `primoMese` (YYYY-MM) dice da quando. `movs` = TUTTI i movimenti. */
export function inizioAnno(movs: Movimento[], anno: number): { parziale: boolean; primoMese: string | null } {
  const primo = primaData(movs)?.slice(0, 7) ?? null
  const parziale = !!primo?.startsWith(`${anno}-`) && !primo.endsWith('-01')
  return { parziale, primoMese: parziale ? primo : null }
}

/** Categorie di `movs` con la quota sul totale; `v` confronta `pari` (fino a oggi) con `prec`, null senza confronto. */
export function categorieConDelta(movs: Movimento[], pari: Movimento[], prec: Movimento[] | null) {
  const mappa = (x: Movimento[]) => new Map(perCategoria(x).map((c) => [c.categoria, c.totale]))
  const [ora, prima, tot] = [mappa(pari), mappa(prec ?? []), totali(movs).uscite]
  return perCategoria(movs).map((c) => ({ ...c, perc: (c.totale / tot) * 100, v: prec && variazione(ora.get(c.categoria) ?? 0, prima.get(c.categoria) ?? 0) }))
}

/** Somma per ogni mese da `da` ad `a` (anche quelli vuoti; oltre i 24 mesi, per anno) dei movimenti che passano il filtro. */
export function serieMensile(movs: Movimento[], da: string, a: string, f: Filtro = { tipo: 'uscita' }): { chiave: string; v: number }[] {
  const mesi: string[] = []
  for (let m = da.slice(0, 7); m <= a.slice(0, 7); m = spostaMese(m, 1)) mesi.push(m)
  const chiavi = mesi.length > 24 ? [...new Set(mesi.map((m) => m.slice(0, 4)))] : mesi
  const g: Record<string, number> = {}
  for (const m of filtra(movs, { ...f, da, a })) {
    const k = m.data.slice(0, chiavi[0].length)
    g[k] = (g[k] ?? 0) + m.importo
  }
  return chiavi.map((chiave) => ({ chiave, v: g[chiave] ?? 0 }))
}

export const percento = (p: number) => (p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`)
