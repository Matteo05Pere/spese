export { euro, euroBreve as breve } from './format' // compatibilità: nel codice nuovo importa da format.ts

/** "1,5" | "1.50" -> 150; null se non valido o <= 0 */
export const aCentesimi = (s: string): number | null => {
  const t = s.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const c = Math.round(parseFloat(t) * 100)
  return c > 0 && Number.isSafeInteger(c) ? c : null
}

const MASSIMO = 1_000_000_000 // 10 milioni di euro: oltre è un errore di battitura, e le somme restano esatte

/** Importo scritto a mano, fino a 10 milioni: come aCentesimi, ma il punto seguito da 3 cifre separa le migliaia ("1.234,56", "1.000"). Non usarla per il CSV, dove il punto è sempre decimale. */
export const aCentesimiModulo = (s: string): number | null => {
  const t = s.trim()
  const c = aCentesimi(/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(t) ? t.replace(/\./g, '') : t)
  return c && c <= MASSIMO ? c : null
}
