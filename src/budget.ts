import { totali } from './calc'
import { giorniNelMese } from './date'
import type { Budget, Dati, Impostazioni, Movimento } from './types'

export type LivelloBudget = 'ok' | 'attenzione' | 'superato'
export interface VoceBudget {
  limite: number
  speso: number
  perc: number // intero, può superare 100
  stato: LivelloBudget
}
export interface StatoBudget {
  totale?: VoceBudget & { quotaGiorno: number }
  categorie: (VoceBudget & { categoria: string })[]
}

function voce(limite: number, movs: Movimento[]): VoceBudget {
  const speso = totali(movs).uscite
  const stato = speso > limite ? 'superato' : speso * 100 >= limite * 80 ? 'attenzione' : 'ok'
  return { limite, speso, perc: Math.floor((speso * 100) / limite), stato }
}

/** Budget del mese (YYYY-MM), solo uscite. Le categorie sono nell'ordine delle Impostazioni; senza budget: { categorie: [] }. */
export function statoBudget(movs: Movimento[], imp: Impostazioni, mese: string, oggi: string): StatoBudget {
  const delMese = movs.filter((m) => m.data.startsWith(mese))
  const limiti = new Map(Object.entries(imp.budget?.perCategoria ?? {}))
  const categorie = imp.categorie.flatMap(({ nome }) => {
    const limite = limiti.get(nome)
    return limite ? [{ categoria: nome, ...voce(limite, delMese.filter((m) => m.categoria === nome)) }] : []
  })
  const limite = imp.budget?.totale
  if (!limite) return { categorie }
  const v = voce(limite, delMese)
  const giorni = giorniNelMese(+mese.slice(0, 4), +mese.slice(5, 7))
  const rimasti = oggi.startsWith(mese) ? giorni - +oggi.slice(8) + 1 : giorni // oggi incluso
  return { totale: { ...v, quotaGiorno: Math.max(0, Math.floor((limite - v.speso) / rimasti)) }, categorie }
}

/** Imposta (o toglie, con null) il limite totale (categoria assente) o di una categoria. */
export function conBudget(imp: Impostazioni, limite: number | null, categoria?: string): Impostazioni {
  const { budget: _, ...resto } = imp
  const b: Budget = { ...imp.budget }
  if (categoria === undefined) {
    if (limite) b.totale = limite
    else delete b.totale
  } else {
    const altre = Object.entries(b.perCategoria ?? {}).filter(([c]) => c !== categoria)
    if (limite) altre.push([categoria, limite])
    if (altre.length) b.perCategoria = Object.fromEntries(altre)
    else delete b.perCategoria
  }
  return Object.keys(b).length ? { ...resto, budget: b } : resto
}

/** Rinomina un metodo o una categoria ovunque compaia: elenco, movimenti e budget. */
export function rinominaVoce(d: Dati, k: 'metodo' | 'categoria', vecchio: string, nuovo: string): Dati {
  const nome = (x: string) => (x === vecchio ? nuovo : x)
  const { metodi, categorie, budget } = d.impostazioni
  const impostazioni = { ...d.impostazioni }
  if (k === 'metodo') impostazioni.metodi = metodi.map(nome)
  else {
    impostazioni.categorie = categorie.map((c) => ({ ...c, nome: nome(c.nome) }))
    if (budget?.perCategoria) impostazioni.budget = { ...budget, perCategoria: Object.fromEntries(Object.entries(budget.perCategoria).map(([c, v]) => [nome(c), v])) }
  }
  return { ...d, impostazioni, movimenti: d.movimenti.map((m) => (m[k] === vecchio ? { ...m, [k]: nuovo } : m)) }
}

/** Toglie la categoria e il suo budget. */
export const senzaCategoria = (imp: Impostazioni, nome: string): Impostazioni =>
  conBudget({ ...imp, categorie: imp.categorie.filter((c) => c.nome !== nome) }, null, nome)
