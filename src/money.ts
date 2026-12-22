export { euro, euroBreve as breve } from './format' // compatibilità: nel codice nuovo importa da format.ts

/** "1,5" | "1.50" -> 150; null se non valido o <= 0 */
export const aCentesimi = (s: string): number | null => {
  const t = s.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const c = Math.round(parseFloat(t) * 100)
  return c > 0 && Number.isSafeInteger(c) ? c : null
}
