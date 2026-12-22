import { intervallo } from './analisi'
import { filtra, totali } from './calc'
import { dataValida } from './date'
import { dataBreve } from './format'
import { aCentesimiModulo } from './money'
import type { Movimento, Tipo } from './types'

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
