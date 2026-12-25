import { addGiorni, MESI, MESI_BREVI, nomeGiorno, oggi, parseData } from './date'
import type { Movimento } from './types'

const EURO = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
const INTERI = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' })
const DECIMALI = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })
const meno = (s: string) => s.replace('-', '−') // un solo segno meno in tutta l'app

/** 123456 -> "1.234,56 €" */
export const euro = (cent: number) => meno(EURO.format(cent / 100))

/** Per spazi stretti (celle del calendario): senza simbolo, senza decimali da 100 € in su. */
export const euroBreve = (cent: number) => meno((Math.abs(cent) >= 10000 ? INTERI : DECIMALI).format(cent / 100))

/** "+100,00 €" per le entrate, "−12,50 €" per le uscite, nessun segno per investimenti e "da dare". */
export const importoConSegno = (m: Pick<Movimento, 'tipo' | 'importo'>) =>
  (m.tipo === 'entrata' ? '+' : m.tipo === 'uscita' ? '−' : '') + euro(m.importo)

const annoSeDiverso = (s: string, rif: string) => (s.slice(0, 4) === rif.slice(0, 4) ? '' : ` ${s.slice(0, 4)}`)

/** "mar 22 dic"; con l'anno solo se diverso da quello corrente ("lun 22 dic 2025"). */
export const dataBreve = (s: string, rif = oggi()) => {
  const d = parseData(s)
  return `${nomeGiorno(s).slice(0, 3)} ${d.getDate()} ${MESI_BREVI[d.getMonth()]}${annoSeDiverso(s, rif)}`
}

/** "22 dicembre 2026" */
export const dataEstesa = (s: string) => {
  const d = parseData(s)
  return `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`
}

/** "2026-12" -> "dic", con l'anno solo se diverso da quello corrente. */
export const meseBreve = (k: string, rif = oggi()) => MESI_BREVI[+k.slice(5, 7) - 1] + annoSeDiverso(k, rif)

/** Intestazione di un gruppo di movimenti: "Oggi · mar 22 dic", "Ieri · lun 21 dic", "Dom 20 dic". */
export const intestazioneGiorno = (s: string, rif = oggi()) => {
  const d = dataBreve(s, rif)
  if (s === rif) return `Oggi · ${d}`
  if (s === addGiorni(rif, -1)) return `Ieri · ${d}`
  return d[0].toUpperCase() + d.slice(1)
}

export const quanti = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`
