import { stessoNome } from './backup'
import { categorieDi, totali, type Filtro } from './calc'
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

export type Voce = 'metodo' | 'categoria'
export interface Rinomina { k: Voce; da: string; a: string }
export const nomiDi = (i: Impostazioni, k: Voce) => (k === 'metodo' ? i.metodi : i.categorie.map((c) => c.nome))

// Le tre funzioni qui sotto ricontrollano sui dati appena riletti e, se la modifica non è (più) possibile, restituiscono `d` tale e quale.

/** Aggiunge un metodo o una categoria, se il nome non c'è già. */
export function aggiungiVoce(d: Dati, k: Voce, nome: string): Dati {
  const i = d.impostazioni
  if (nomiDi(i, k).some((x) => stessoNome(x, nome))) return d
  return { ...d, impostazioni: k === 'metodo' ? { ...i, metodi: [...i.metodi, nome] } : { ...i, categorie: [...i.categorie, { nome, parole: [] }] } }
}

/** Toglie un metodo o una categoria (con il suo budget), se non è in uso, non è l'unico e non è "Altro". */
export function eliminaVoce(d: Dati, k: Voce, nome: string): Dati {
  const i = d.impostazioni, nomi = nomiDi(i, k)
  if (!nomi.includes(nome) || nomi.length < 2 || (k === 'categoria' && nome === 'Altro') || d.movimenti.some((m) => m[k] === nome)) return d
  return { ...d, impostazioni: k === 'metodo' ? { ...i, metodi: i.metodi.filter((x) => x !== nome) } : senzaCategoria(i, nome) }
}

/** Rinomina un metodo o una categoria ovunque compaia: elenco, movimenti e budget. */
export function rinominaVoce(d: Dati, k: Voce, vecchio: string, nuovo: string): Dati {
  const nomi = nomiDi(d.impostazioni, k)
  if (!nomi.includes(vecchio) || nomi.some((x) => x !== vecchio && stessoNome(x, nuovo))) return d
  const nome = (x: string) => (x === vecchio ? nuovo : x)
  const { metodi, categorie, budget } = d.impostazioni
  const impostazioni = { ...d.impostazioni }
  if (k === 'metodo') impostazioni.metodi = metodi.map(nome)
  else {
    impostazioni.categorie = categorie.map((c) => ({ ...c, nome: nome(c.nome) }))
    // un budget rimasto sotto il nome nuovo non appartiene a nessuna categoria: vince quello della rinominata
    if (budget?.perCategoria) impostazioni.budget = { ...budget, perCategoria: Object.fromEntries(Object.entries(budget.perCategoria).filter(([c]) => c === vecchio || c !== nuovo).map(([c, v]) => [nome(c), v])) }
  }
  return { ...d, impostazioni, movimenti: d.movimenti.map((m) => (m[k] === vecchio ? { ...m, [k]: nuovo } : m)) }
}

/** Toglie la categoria e il suo budget. */
export const senzaCategoria = (imp: Impostazioni, nome: string): Impostazioni =>
  conBudget({ ...imp, categorie: imp.categorie.filter((c) => c.nome !== nome) }, null, nome)

/** Il movimento con i nomi di oggi: segue le rinomine; una voce eliminata diventa "Altro" (o il primo metodo). Un nome fuori elenco ma ancora usato da altri movimenti resta com'è. */
export function seguiRinomine(m: Movimento, d: Dati, rinomine: Rinomina[]): Movimento {
  const segui = (k: Voce, riserva: string) => {
    const nomi = nomiDi(d.impostazioni, k)
    if (nomi.includes(m[k])) return m[k]
    const n = rinomine.reduce((x, r) => (r.k === k && r.da === x ? r.a : x), m[k])
    return nomi.includes(n) || d.movimenti.some((x) => x[k] === n) ? n : riserva
  }
  return { ...m, metodo: segui('metodo', d.impostazioni.metodi[0] ?? m.metodo), categoria: segui('categoria', 'Altro') }
}

/** Il filtro con il nome nuovo al posto del vecchio. */
export const rinominaNelFiltro = (f: Filtro, { k, da, a }: Rinomina): Filtro => {
  const nome = (x: string) => (x === da ? a : x)
  if (k === 'metodo') return f.metodo === da ? { ...f, metodo: a } : f
  return categorieDi(f).includes(da) ? { ...f, categoria: f.categoria && nome(f.categoria), categorie: f.categorie?.map(nome) } : f
}

/** Il testo del campo rapido con il nuovo nome del metodo. Per le categorie resta com'è: lì le parole sono la nota. */
export const rinominaNellaBozza = (testo: string, { k, da, a }: Rinomina) =>
  k === 'metodo' ? testo.replace(new RegExp(`(^|\\s)${da.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'i'), (_, prima) => prima + a) : testo
