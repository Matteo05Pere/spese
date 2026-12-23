import { stessoNome } from './backup'
import { totali } from './calc'
import { dataValida } from './date'
import type { Dati, Lavoro, Movimento, Tipo } from './types'

export const CATEGORIA_LAVORO = 'Lavoro'
export const ORE_MASSIME = 10_000

export const tipoDaLavoro = (t: Tipo) => t === 'entrata' || t === 'da_avere'

/** Un guadagno (incassato o da avere) con i dati del lavoro, o nella categoria "Lavoro". */
export const eLavoro = (m: Movimento) => tipoDaLavoro(m.tipo) && (!!m.lavoro || m.categoria === CATEGORIA_LAVORO)

/** Solo i campi validi: un file rovinato non deve far perdere il movimento. */
export function lavoroPulito(x: unknown): Lavoro | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return
  const { nome, ore, paga, dal, al } = x as Record<string, unknown>
  const r: Lavoro = {}
  if (typeof nome === 'string' && nome.trim()) r.nome = nome.trim()
  // due decimali, come nel foglio e nel CSV
  const h = typeof ore === 'number' ? Math.round(ore * 100) / 100 : 0
  if (h > 0 && h <= ORE_MASSIME) r.ore = h
  if (Number.isSafeInteger(paga) && (paga as number) > 0) r.paga = paga as number
  if (typeof dal === 'string' && dataValida(dal)) r.dal = dal
  if (typeof al === 'string' && dataValida(al)) r.al = al
  return r
}

/** "7,5" -> 7.5; null se non è un numero di ore valido. */
export function leggiOre(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n > 0 && n <= ORE_MASSIME ? n : null
}

export const oreTesto = (ore: number) => String(Math.round(ore * 100) / 100).replace('.', ',')

/** Importo proposto da ore × paga, in centesimi. */
export const proposto = (ore: number, paga: number) => Math.round((Math.round(ore * 100) * paga) / 100)

/** "Da avere" incassato: diventa un'entrata di `oggi`. Senza periodo, il giorno di prima resta come periodo lavorato. */
export function pagato(m: Movimento, oggi: string): Movimento {
  const senzaPeriodo = !m.lavoro?.dal && !m.lavoro?.al && m.data < oggi && eLavoro(m)
  return { ...m, tipo: 'entrata', data: oggi, ...(senzaPeriodo && { lavoro: { ...m.lavoro, dal: m.data, al: m.data } }) }
}

const cambia = (d: Dati, id: string, se: Tipo, fn: (m: Movimento) => Movimento): Dati =>
  d.movimenti.some((m) => m.id === id && m.tipo === se) ? { ...d, movimenti: d.movimenti.map((m) => (m.id === id ? fn(m) : m)) } : d

// Sui dati appena riletti (useStore().trasforma): se nel frattempo il movimento è cambiato o sparito, non si tocca.
export const segnaPagato = (d: Dati, id: string, oggi: string) => cambia(d, id, 'da_avere', (m) => pagato(m, oggi))

/** Rimette tipo, data e periodo di `prima`; il resto resta com'è adesso. */
export const annullaPagato = (d: Dati, prima: Movimento) =>
  cambia(d, prima.id, 'entrata', (m) => {
    const { lavoro: _, ...resto } = m
    const lavoro = m.lavoro && { ...m.lavoro, dal: prima.lavoro?.dal, al: prima.lavoro?.al }
    if (lavoro && !lavoro.dal) delete lavoro.dal
    if (lavoro && !lavoro.al) delete lavoro.al
    const tieni = lavoro && (prima.lavoro || Object.keys(lavoro).length)
    return { ...resto, tipo: prima.tipo, data: prima.data, ...(tieni && { lavoro }) }
  })

export interface Voce {
  ore: number
  guadagnato: number
  speso: number
  rimasto: number
  /** €/ora in centesimi, dalle sole registrazioni con ore; null se non ce ne sono. */
  media: number | null
  senzaOre: number
}

/** `movs` = tutti i movimenti dello stesso periodo. "Da avere" resta fuori da ore, guadagnato e media. */
export function riepilogo(movs: Movimento[]): Voce {
  const paghe = movs.filter((m) => m.tipo === 'entrata' && eLavoro(m))
  const conOre = paghe.filter((m) => m.lavoro?.ore)
  const somma = (l: Movimento[]) => l.reduce((s, m) => s + m.importo, 0)
  const ore = Math.round(conOre.reduce((s, m) => s + m.lavoro!.ore!, 0) * 100) / 100
  const guadagnato = somma(paghe)
  const speso = totali(movs).uscite
  return { ore, guadagnato, speso, rimasto: guadagnato - speso, media: ore ? Math.round(somma(conOre) / ore) : null, senzaOre: paghe.length - conOre.length }
}

/** Ore, guadagno e media divisi per nome del lavoro ('' = senza nome), dal più redditizio. */
export function perLavoro(movs: Movimento[]): (Voce & { nome: string })[] {
  const gruppi: { nome: string; movs: Movimento[] }[] = []
  for (const m of movs) {
    if (m.tipo !== 'entrata' || !eLavoro(m)) continue
    const nome = m.lavoro?.nome ?? ''
    const g = gruppi.find((x) => stessoNome(x.nome, nome))
    if (g) g.movs.push(m)
    else gruppi.push({ nome, movs: [m] })
  }
  return gruppi.map((g) => ({ nome: g.nome, ...riepilogo(g.movs) })).sort((a, b) => b.guadagnato - a.guadagnato)
}

export interface Anno extends Voce {
  anno: string
  lavori: (Voce & { nome: string })[]
  mesi: (Voce & { mese: string; movimenti: Movimento[] })[]
}

const recenti = (a: Movimento, b: Movimento) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id)

/** Gli anni con un guadagno da lavoro incassato, più quello in corso, dal più recente; l'anno è quello del pagamento. */
export function anniLavoro(movs: Movimento[], corrente: string): Anno[] {
  const paghe = movs.filter((m) => m.tipo === 'entrata' && eLavoro(m))
  const anni = [...new Set([corrente, ...paghe.map((m) => m.data.slice(0, 4))])].sort().reverse()
  return anni.map((anno) => {
    const delAnno = movs.filter((m) => m.data.startsWith(anno))
    const mie = paghe.filter((m) => m.data.startsWith(anno)).sort(recenti)
    // anche i mesi di sole spese: così i "rimasto" dei mesi fanno quello dell'anno
    const conDati = delAnno.filter((m) => m.tipo === 'uscita' || (m.tipo === 'entrata' && eLavoro(m)))
    const mesi = [...new Set(conDati.map((m) => m.data.slice(0, 7)))].sort().reverse().map((mese) => ({
      mese,
      movimenti: mie.filter((m) => m.data.startsWith(mese)),
      ...riepilogo(delAnno.filter((m) => m.data.startsWith(mese))),
    }))
    return { anno, lavori: perLavoro(delAnno), mesi, ...riepilogo(delAnno) }
  })
}

export const daAvere = (movs: Movimento[]) => movs.filter((m) => m.tipo === 'da_avere').sort(recenti)

/** I nomi dei lavori già usati, dal più recente: per proporli nel foglio. */
export function nomiLavoro(movs: Movimento[]): string[] {
  const nomi: string[] = []
  for (const m of [...movs].sort(recenti)) {
    const n = m.lavoro?.nome
    if (n && !nomi.some((x) => stessoNome(x, n))) nomi.push(n)
  }
  return nomi
}

/** Nome e paga dell'ultima registrazione di lavoro (o dell'ultima con quel nome). */
export function ultimoLavoro(movs: Movimento[], nome?: string): Pick<Lavoro, 'nome' | 'paga'> {
  const usati = movs.filter((m) => m.lavoro && eLavoro(m) && (nome === undefined || stessoNome(m.lavoro.nome ?? '', nome))).sort(recenti)
  return { nome: usati[0]?.lavoro?.nome, paga: usati.find((m) => m.lavoro!.paga)?.lavoro!.paga }
}

/** Nome e paga con cui si apre il foglio. Solo un foglio vuoto ripropone gli ultimi: modifica e Duplica mostrano ciò che c'è. */
export const lavoroIniziale = (movs: Movimento[], iniziale: Partial<Movimento>): Lavoro | undefined =>
  iniziale.id || iniziale.importo !== undefined ? iniziale.lavoro : { ...ultimoLavoro(movs), ...iniziale.lavoro }

/** In una registrazione nuova, cambiando lavoro arriva la sua paga se quella presente era solo la proposta. undefined = non toccarla. */
export function pagaPerNome(movs: Movimento[], paga: number | null, prima: string, poi: string): number | undefined {
  const proposta = ultimoLavoro(movs, prima).paga ?? ultimoLavoro(movs).paga
  return paga === (proposta ?? null) ? ultimoLavoro(movs, poi).paga : undefined
}
