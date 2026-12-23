const p2 = (n: number) => String(n).padStart(2, '0')

export const fmtData = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const oggi = () => fmtData(new Date())
export const parseData = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** YYYY-MM-DD che esiste davvero (scarta 2026-02-31, 2026-13-45). */
export const dataValida = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fmtData(parseData(s)) === s
export const addGiorni = (s: string, n: number) => {
  const d = parseData(s)
  d.setDate(d.getDate() + n)
  return fmtData(d)
}
export const giorniNelMese = (y: number, m: number) => new Date(y, m, 0).getDate() // m = 1..12
export const giorniTra = (da: string, a: string) =>
  Math.round((parseData(a).getTime() - parseData(da).getTime()) / 86400000) + 1

export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
export const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']
export const nomeGiorno = (s: string) => GIORNI[parseData(s).getDay()]
/** "mercoledì 23 dicembre"; con l'anno solo se diverso da quello di `rif`. */
export const dataTitolo = (s: string, rif = oggi()) => dataLunga(s).replace(` ${rif.slice(0, 4)}`, '')
export const dataLunga = (s: string) => {
  const d = parseData(s)
  return `${nomeGiorno(s)} ${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`
}
