import { intervallo, testoIntervallo } from './analisi'
import { statoBudget } from './budget'
import { filtra, totali } from './calc'
import { dataValida } from './date'
import { dataBreve, euro } from './format'
import { aCentesimiModulo } from './money'
import type { Impostazioni, Movimento, Tipo } from './types'

/** Quello che si vede nel foglio movimento: l'importo è ancora testo. */
export interface ValoriFoglio {
  importo: string
  tipo: Tipo
  metodo: string
  categoria: string
  data: string
  nota: string
  chiuso: boolean
}
export interface ErroreFoglio {
  campo?: 'importo' | 'data'
  testo: string
}

/** Uscite della settimana (da lunedì) e del mese in cui cade `oggi`. */
export function speseCorrenti(movs: Movimento[], oggi: string) {
  const base = { mese: oggi.slice(0, 7), anno: +oggi.slice(0, 4), da: oggi, a: oggi }
  const uscite = (tipo: 'settimana' | 'mese') => totali(filtra(movs, intervallo({ ...base, tipo }, oggi, movs))).uscite
  return { settimana: uscite('settimana'), mese: uscite('mese') }
}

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
  return null
}

/** Il movimento da salvare; parte da `iniziale` per non perdere campi che il foglio non mostra. Chiamare solo dopo validaFoglio. */
export function daFoglio(iniziale: Partial<Movimento>, v: ValoriFoglio, id: string): Movimento {
  const { chiuso: _, ...resto } = iniziale
  const m = { ...resto, id, data: v.data, importo: aCentesimiModulo(v.importo)!, tipo: v.tipo, metodo: v.metodo, categoria: v.categoria, nota: v.nota.trim() }
  return v.tipo === 'da_dare' && v.chiuso ? { ...m, chiuso: true } : m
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
