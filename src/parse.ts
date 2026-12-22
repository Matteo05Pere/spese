import { addGiorni, dataValida, fmtData, parseData } from './date'
import { norm, parole as elencoParole } from './calc'
import { categoriaImparata } from './frequenti'
import { aCentesimiModulo } from './money'
import type { Categoria, Impostazioni, Movimento, Tipo } from './types'

export interface Bozza {
  data: string
  importo: number
  tipo: Tipo
  metodo: string
  categoria: string
  nota: string
}

const DATA_IT = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/

function parseDataToken(t: string, oggi: string): string | null {
  const l = norm(t).replace(/^l['’]/, '')
  if (l === 'oggi') return oggi
  if (l === 'ieri') return addGiorni(oggi, -1)
  if (l === 'altroieri') return addGiorni(oggi, -2)
  if (dataValida(t)) return t
  const m = DATA_IT.exec(t)
  if (!m) return null
  const anno = Number(m[3] ?? oggi.slice(0, 4))
  if (anno < 1900 || anno > 2200) return null
  const o = parseData(oggi)
  const limite = fmtData(new Date(o.getFullYear(), o.getMonth() + 3, o.getDate()))
  // senza anno: quest'anno fino a tre mesi nel futuro, altrimenti l'anno scorso ("31/12" scritto a gennaio)
  for (const a of m[3] ? [anno] : [anno, anno - 1]) {
    const d = new Date(a, Number(m[2]) - 1, Number(m[1]))
    if (d.getMonth() === Number(m[2]) - 1 && (m[3] || fmtData(d) <= limite)) return fmtData(d) // il mese cambia con 31/02 o 29/02
  }
  return null
}

// confronto "a parole intere"
const parole = (s: string) => elencoParole(s).join(' ')

/**
 * Categoria proposta per una nota: quella già usata per la stessa nota, poi nome o parola chiave (parole intere), poi "Altro".
 * "Altro" nello storico non vince sulle parole chiave: vuol dire solo "mai classificata". Usata dal campo rapido e dal foglio.
 */
export function proponiCategoria(nota: string, tipo: Tipo, categorie: Categoria[], storico: Movimento[]): string {
  const imparata = categoriaImparata(storico, nota, tipo, categorie.map((c) => c.nome))
  if (imparata && imparata !== 'Altro') return imparata
  const testo = ` ${parole(nota)} `
  return categorie.find((c) => [c.nome, ...c.parole].some((p) => parole(p) && testo.includes(` ${parole(p)} `)))?.nome ?? 'Altro'
}

const spezza = (input: string) =>
  input
    .replace(/(\d)€(\d{2})(?!\d)/g, '$1,$2') // "1€50"
    .replace(/€/g, ' ') // "1,50€", "€1,50", "1,50 €"
    .replace(/−/g, '-')
    .replace(/(^|\s)([+-])\s+(?=\d)/, '$1$2') // "+ 100" = "+100"
    .replace(/\bda\s+dare\b/gi, 'dare')
    .replace(/\baltro\s+ieri\b/gi, 'altroieri')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
const numero = (t: string) => /^[+-]?[\d.,]+$/.test(t) && /\d/.test(t)
const migliaiaConSpazio = (t: string[], i: number) => /^[+-]?[1-9]\d{0,2}$/.test(t[i]) && /^\d{3}(,\d{1,2})?$/.test(t[i + 1] ?? '')

/** "1 000 affitto": mille euro, o un euro per "000 affitto"? parseRapido la rifiuta e il campo spiega come scriverla. */
export function importoAmbiguo(input: string) {
  const t = spezza(input)
  const i = t.findIndex(numero)
  return i >= 0 && migliaiaConSpazio(t, i)
}

/**
 * `<importo> <testo> [metodo] [data]`, `+` davanti all'importo = entrata, `-` = uscita. Senza segno la categoria Lavoro è un'entrata ("100 stipendio").
 * `oggi` = data reale (per "ieri", "oggi"); `base` = data di default se non scritta (es. il giorno che stai guardando).
 * Con `storico` la categoria già usata per la stessa nota vince sulle parole chiave.
 * Il metodo è riconosciuto solo come ULTIMA parte del testo ("10 carta regalo" resta una nota). null se manca un importo valido.
 */
export function parseRapido(input: string, imp: Impostazioni, oggi: string, base = oggi, storico: Movimento[] = []): Bozza | null {
  const tokens = spezza(input)
  // il primo token che sembra un numero deve essere un importo valido ("12,345" o "1.5.2" -> rifiutato, non ignorato)
  const i = tokens.findIndex(numero)
  if (i < 0 || migliaiaConSpazio(tokens, i)) return null
  const raw = tokens[i]
  const importo = aCentesimiModulo(raw.replace(/^[+-]/, ''))
  if (!importo) return null

  let tipo: Tipo = raw.startsWith('+') ? 'entrata' : 'uscita'
  let esplicito = /^[+-]/.test(raw)
  let data = base
  const resto: string[] = []
  tokens.forEach((t, k) => {
    if (k === i) return
    const d = parseDataToken(t, oggi)
    if (d) data = d
    else if (norm(t) === 'investimento') (tipo = 'investimento'), (esplicito = true)
    else if (norm(t) === 'dare') (tipo = 'da_dare'), (esplicito = true)
    else resto.push(t)
  })

  // metodo: i metodi (anche di più parole) che chiudono il testo; vince il più lungo
  let metodo = imp.metodi[0] ?? ''
  let nota = resto
  const finali = imp.metodi.filter((m) => parole(m)).sort((a, b) => parole(b).split(' ').length - parole(a).split(' ').length)
  for (const m of finali) {
    const n = parole(m).split(' ').length
    if (resto.length >= n && parole(resto.slice(-n).join(' ')) === parole(m)) {
      metodo = m
      nota = resto.slice(0, -n)
      break
    }
  }

  const scegli = (t: Tipo) => proponiCategoria(nota.join(' '), t, imp.categorie, storico)
  let categoria = scegli(tipo)
  if (!esplicito && categoria === 'Lavoro') {
    tipo = 'entrata'
    categoria = scegli(tipo)
  }
  return { data, importo, tipo, metodo, categoria, nota: nota.join(' ') }
}
