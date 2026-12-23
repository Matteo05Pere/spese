import { intervallo, testoIntervallo } from './analisi'
import { statoBudget, type VoceBudget } from './budget'
import { filtra, perGiorno, totali } from './calc'
import { addGiorni, dataValida, giorniTra, nomeGiorno } from './date'
import { dataBreve, euro } from './format'
import { aCentesimiModulo } from './money'
import { CATEGORIA_LAVORO, leggiOre, proposto, tipoDaLavoro } from './lavoro'
import type { Impostazioni, Lavoro, Movimento, Tipo } from './types'

/** Quello che si vede nel foglio movimento: l'importo è ancora testo. */
export interface ValoriFoglio {
  importo: string
  tipo: Tipo
  metodo: string
  categoria: string
  data: string
  nota: string
  chiuso: boolean
  lavoro?: CampiLavoro
}
/** I campi del lavoro nel foglio, ancora testo. */
export type CampiLavoro = Record<'nome' | 'ore' | 'paga' | 'dal' | 'al', string>
export interface ErroreFoglio {
  campo?: 'importo' | 'data' | 'ore' | 'paga' | 'al'
  testo: string
}

/** Uscite della settimana (da lunedì) e del mese in cui cade `oggi`. */
export function speseCorrenti(movs: Movimento[], oggi: string) {
  const base = { mese: oggi.slice(0, 7), anno: +oggi.slice(0, 4), da: oggi, a: oggi }
  const uscite = (tipo: 'settimana' | 'mese') => totali(filtra(movs, intervallo({ ...base, tipo }, oggi, movs))).uscite
  return { settimana: uscite('settimana'), mese: uscite('mese') }
}

/** Le uscite dei 7 giorni che finiscono con `giorno`, dal più vecchio. `quota` = altezza della barra, 0–100 rispetto al giorno più caro. */
export function ultimiSette(movs: Movimento[], giorno: string) {
  const giorni = Array.from({ length: 7 }, (_, i) => addGiorni(giorno, i - 6))
  const uscite = giorni.map((g) => totali(movs.filter((m) => m.data === g)).uscite)
  const max = Math.max(1, ...uscite)
  return giorni.map((data, i) => ({ data, lettera: nomeGiorno(data)[0].toUpperCase(), uscite: uscite[i], quota: Math.round((uscite[i] / max) * 100) }))
}

/** I movimenti degli ultimi `n` giorni con movimenti prima di `giorno`. */
export function giorniPrima(movs: Movimento[], giorno: string, n = 3): Movimento[] {
  const giorni = perGiorno(movs.filter((m) => m.data < giorno))
  return Object.keys(giorni).sort().slice(-n).flatMap((g) => giorni[g])
}

/** Riga sopra la data: un saluto se è oggi, altrimenti quanto è lontano il giorno. */
export function saluto(giorno: string, oggi: string, ora: number): string {
  if (giorno === oggi) return ora < 5 ? 'Buonanotte' : ora < 13 ? 'Buongiorno' : ora < 18 ? 'Buon pomeriggio' : 'Buonasera'
  const n = giorniTra(oggi, giorno) - 1
  if (Math.abs(n) === 1) return n > 0 ? 'Domani' : 'Ieri'
  return n > 0 ? `Fra ${n} giorni` : `${-n} giorni fa`
}

/** Quanto resta del budget del mese. A mese finito non "resta" più niente: è avanzato. */
export const testoBudget = ({ limite, speso }: Pick<VoceBudget, 'limite' | 'speso'>, finito: boolean) =>
  speso > limite ? `Budget superato di ${euro(speso - limite)}` : `${finito ? 'Avanzati' : 'Restano'} ${euro(limite - speso)}`

/** "del 6 dic" ma "dell’8 dic"; "al 90%" ma "all’85%". */
const conArticolo = (prep: 'del' | 'al', x: string) => (/^(8|11?\b)/.test(x) ? `${prep}l’${x}` : `${prep} ${x}`)

/** Etichette del riepilogo: giorno, settimana e mese sono sempre quelli del giorno che si guarda. */
export function nomiPeriodi(giorno: string, oggi: string) {
  const nome = (tipo: 'settimana' | 'mese') => {
    const di = (g: string) => intervallo({ tipo, mese: g.slice(0, 7), anno: 0, da: '', a: '' }, g, [])
    const { da, a } = di(giorno)
    if (da === di(oggi).da) return tipo === 'mese' ? 'Questo mese' : 'Questa settimana'
    const t = testoIntervallo(da, a, oggi)
    return tipo === 'mese' ? t[0].toUpperCase() + t.slice(1) : `Settimana ${t}`
  }
  return { giorno: giorno === oggi ? 'Speso oggi' : `Uscite ${conArticolo('del', testoIntervallo(giorno, giorno, oggi))}`, settimana: nome('settimana'), mese: nome('mese') }
}

/** "Da dare" non ancora saldati, di qualunque data. */
export function daDareAperti(movs: Movimento[]) {
  const aperti = movs.filter((m) => m.tipo === 'da_dare' && !m.chiuso)
  return { numero: aperti.length, totale: aperti.reduce((s, m) => s + m.importo, 0) }
}

export function validaFoglio(v: ValoriFoglio): ErroreFoglio | null {
  if (!v.importo.trim()) return { campo: 'importo', testo: 'Scrivi l’importo.' }
  if (!aCentesimiModulo(v.importo)) return { campo: 'importo', testo: 'Importo non valido: scrivi per esempio 12,50.' }
  if (!dataValida(v.data)) return { campo: 'data', testo: 'Scegli una data.' }
  return v.lavoro ? validaLavoro(v.lavoro) : null
}

function validaLavoro({ ore, paga, dal, al }: CampiLavoro): ErroreFoglio | null {
  if (ore.trim() && !leggiOre(ore)) return { campo: 'ore', testo: 'Ore non valide: scrivi per esempio 7,5.' }
  if (paga.trim() && !aCentesimiModulo(paga)) return { campo: 'paga', testo: 'Paga non valida: scrivi per esempio 10 o 9,50.' }
  if (dal && al && dal > al) return { campo: 'al', testo: 'Nel periodo lavorato “dal” è dopo “al”.' }
  return null
}

/** Il foglio mostra i campi del lavoro: guadagno in categoria Lavoro, o che aveva già quei dati e non ha cambiato categoria. */
export const conLavoro = (iniziale: Partial<Movimento>, tipo: Tipo, categoria: string) =>
  tipoDaLavoro(tipo) && (categoria === CATEGORIA_LAVORO || (!!iniziale.lavoro && (iniziale.categoria === undefined || categoria === iniziale.categoria)))

export const campiLavoro = (l: Lavoro = {}): CampiLavoro => ({ nome: l.nome ?? '', ore: l.ore ? importoOre(l.ore) : '', paga: importoTesto(l.paga), dal: l.dal ?? '', al: l.al ?? '' })
const importoOre = (ore: number) => String(ore).replace('.', ',')

const daOre = ({ ore, paga }: CampiLavoro) => {
  const [o, p] = [leggiOre(ore), aCentesimiModulo(paga)]
  return o && p ? importoTesto(proposto(o, p)) : ''
}
export const propostaIniziale = (importo: string, l: CampiLavoro) => (importo && importo === daOre(l) ? importo : '')

/**
 * L'importo segue ore × paga finché è vuoto o è ancora l'ultima proposta `applicata`: una cifra scritta a mano non si tocca,
 * nemmeno se per caso coincide con un calcolo a metà ("1" mentre si scrive "12").
 */
export function importoDaOre(importo: string, applicata: string, poi: CampiLavoro): { importo: string; applicata: string } {
  const nuovo = daOre(poi)
  if (!nuovo || (importo.trim() && importo !== applicata)) return { importo, applicata }
  return { importo: nuovo, applicata: nuovo }
}

function daCampi({ nome, ore, paga, dal, al }: CampiLavoro): Lavoro {
  const o = leggiOre(ore), p = aCentesimiModulo(paga)
  return { ...(nome.trim() && { nome: nome.trim() }), ...(o && { ore: o }), ...(p && { paga: p }), ...(dal && { dal }), ...(al && { al }) }
}

/** Il movimento da salvare; parte da `iniziale` per non perdere campi che il foglio non mostra. Chiamare solo dopo validaFoglio. */
export function daFoglio(iniziale: Partial<Movimento>, v: ValoriFoglio, id: string): Movimento {
  const { chiuso: _, lavoro: __, ...resto } = iniziale
  const m = { ...resto, id, data: v.data, importo: aCentesimiModulo(v.importo)!, tipo: v.tipo, metodo: v.metodo, categoria: v.categoria, nota: v.nota.trim() }
  if (v.tipo === 'da_dare' && v.chiuso) return { ...m, chiuso: true }
  if (!conLavoro(iniziale, v.tipo, v.categoria)) return m
  const lavoro = v.lavoro ? daCampi(v.lavoro) : iniziale.lavoro
  // un oggetto vuoto resta se c'era già: tiene la registrazione nella vista Lavoro anche senza la categoria
  return lavoro && (Object.keys(lavoro).length || (iniziale.lavoro && v.categoria !== CATEGORIA_LAVORO)) ? { ...m, lavoro } : m
}

/** Importo come lo si scrive nel campo: 123456 -> "1234,56" */
export const importoTesto = (cent?: number) => (cent ? (cent / 100).toFixed(2).replace('.', ',') : '')

/** Testo dell'avviso dopo un salvataggio. `visibile` = il movimento è già sotto gli occhi, non serve "Vedi". */
export const testoSalvata = (modifica: boolean, visibile: boolean, data: string, oggi?: string) =>
  visibile ? 'Salvata' : `${modifica ? 'Spostata' : 'Aggiunta'} a ${dataBreve(data, oggi)}`

/** Avviso completo dopo un salvataggio: che cosa, quanto e, se la spesa porta il budget della categoria all'80% o oltre, a che punto è. */
export function testoAvviso(inizio: string, m: Movimento, movs: Movimento[], imp: Impostazioni, oggi: string) {
  const nota = m.nota.length > 40 ? `${m.nota.slice(0, 39)}…` : m.nota
  const testo = `${inizio}: ${nota || m.categoria} ${euro(m.importo)}`
  const mese = oggi.slice(0, 7)
  if (m.tipo !== 'uscita' || !m.data.startsWith(mese)) return testo
  const b = statoBudget([...movs.filter((x) => x.id !== m.id), m], imp, mese, oggi).categorie.find((c) => c.categoria === m.categoria)
  if (!b || b.stato === 'ok') return testo
  return `${testo} · budget ${m.categoria} ${b.stato === 'superato' ? `superato di ${euro(b.speso - b.limite)}` : conArticolo('al', `${b.perc}%`)}`
}
