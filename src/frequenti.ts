import { norm } from './calc'
import { addGiorni } from './date'
import { ordina } from './ordina'
import type { Movimento, Tipo } from './types'

export type Frequente = Pick<Movimento, 'tipo' | 'importo' | 'metodo' | 'categoria' | 'nota'>

/** Le uscite con nota ripetute almeno 3 volte negli ultimi 60 giorni, dalla più usata; valori dell'ultimo uso. Con `categorie` esclude quelle che non esistono più. */
export function frequenti(movs: Movimento[], oggi: string, n = 6, categorie?: string[]): Frequente[] {
  const da = addGiorni(oggi, -59)
  const gruppi = new Map<string, { ultimo: Movimento; usi: number }>()
  for (const m of ordina(movs)) {
    if (m.tipo !== 'uscita' || !m.nota.trim() || m.data < da || m.data > oggi || (categorie && !categorie.includes(m.categoria))) continue
    const k = `${norm(m.nota.trim())}|${m.metodo}`
    const g = gruppi.get(k)
    if (g) g.usi++
    else gruppi.set(k, { ultimo: m, usi: 1 })
  }
  return [...gruppi.values()]
    .filter((g) => g.usi >= 3)
    .sort((a, b) => b.usi - a.usi)
    .slice(0, n)
    .map(({ ultimo: { tipo, importo, metodo, categoria, nota } }) => ({ tipo, importo, metodo, categoria, nota }))
}

/** Categoria più usata finora con questa stessa nota (nota intera, senza maiuscole né accenti); null se mai usata o se la categoria non esiste più. */
export function categoriaImparata(movs: Movimento[], nota: string, tipo: Tipo, categorie: string[]): string | null {
  const t = norm(nota.trim())
  if (!t) return null
  const usi = new Map<string, number>()
  for (const m of ordina(movs)) // a parità di usi vince la più recente
    if (m.tipo === tipo && norm(m.nota.trim()) === t && categorie.includes(m.categoria)) usi.set(m.categoria, (usi.get(m.categoria) ?? 0) + 1)
  return [...usi].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
