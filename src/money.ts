export const euro = (cent: number) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(cent / 100)

/** Per spazi stretti (celle del calendario): senza simbolo, senza decimali da 100 € in su. */
export const breve = (cent: number) =>
  new Intl.NumberFormat('it-IT', { minimumFractionDigits: cent >= 10000 ? 0 : 2, maximumFractionDigits: cent >= 10000 ? 0 : 2 }).format(cent / 100)

/** "1,5" | "1.50" -> 150; null se non valido o <= 0 */
export const aCentesimi = (s: string): number | null => {
  const t = s.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const c = Math.round(parseFloat(t) * 100)
  return c > 0 && Number.isSafeInteger(c) ? c : null
}
