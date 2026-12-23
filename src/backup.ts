import { dataValida } from './date'
import { uid } from './id'
import { aCentesimi } from './money'
import { lavoroPulito, leggiOre, oreTesto, tipoDaLavoro } from './lavoro'
import { norm } from './calc'
import { IMPOSTAZIONI_DEFAULT, TIPI, type Budget, type Dati, type Movimento, type Tipo } from './types'

export const toJson = (d: Dati) => JSON.stringify({ versione: 1, ...d }, null, 2)

const CAMPI = ['data', 'importo', 'tipo', 'metodo', 'categoria', 'nota']
const CAMPI_LAVORO = ['lavoro', 'ore', 'paga', 'dal', 'al']
const str = (x: unknown): x is string => typeof x === 'string'
const limite = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0

/** Tiene solo i limiti validi di categorie esistenti: un budget rovinato non deve impedire di recuperare i movimenti. */
function budgetPulito(b: any, categorie: Map<string, unknown>): Budget | undefined {
  if (!b || typeof b !== 'object') return
  const r: Budget = {}
  if (limite(b.totale)) r.totale = b.totale
  if (b.perCategoria && typeof b.perCategoria === 'object' && !Array.isArray(b.perCategoria)) {
    const voci = Object.entries(b.perCategoria).filter((v): v is [string, number] => categorie.has(v[0]) && limite(v[1]))
    if (voci.length) r.perCategoria = Object.fromEntries(voci)
  }
  return Object.keys(r).length ? r : undefined
}

/** Valida tutta la struttura: un file sbagliato non deve distruggere né rompere i dati esistenti. */
export function fromJson(s: string): Dati {
  let o: any
  try {
    o = JSON.parse(s.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('File JSON non valido')
  }
  const imp = o?.impostazioni
  if (
    !o || !Array.isArray(o.movimenti) ||
    !o.note || typeof o.note !== 'object' || Array.isArray(o.note) || !Object.entries(o.note).every(([k, v]) => dataValida(k) && str(v)) ||
    !imp || !Array.isArray(imp.metodi) || !imp.metodi.every((m: unknown) => str(m) && m) ||
    !Array.isArray(imp.categorie) || !imp.categorie.length || !imp.categorie.every((c: any) => c && str(c.nome) && c.nome && Array.isArray(c.parole) && c.parole.every(str))
  )
    throw new Error('File non valido')
  const ids = new Set<string>()
  for (const m of o.movimenti) {
    if (!m || !str(m.id) || !m.id || ids.has(m.id) || !dataValida(m.data) || !Number.isSafeInteger(m.importo) || m.importo <= 0 || !TIPI.includes(m.tipo) || !str(m.metodo) || !str(m.categoria))
      throw new Error('Movimento non valido nel file')
    ids.add(m.id)
  }
  // file scritti a mano o da versioni con difetti: si aggiusta ciò che si può invece di rifiutare i movimenti
  const metodi: string[] = imp.metodi.length ? [...new Set<string>(imp.metodi)] : [...IMPOSTAZIONI_DEFAULT.metodi]
  const parole = new Map<string, string[]>()
  for (const c of imp.categorie) parole.set(c.nome, [...new Set([...(parole.get(c.nome) ?? []), ...c.parole])])
  if (!parole.has('Altro')) parole.set('Altro', []) // l'app la propone sempre
  const budget = budgetPulito(imp.budget, parole)
  return {
    movimenti: o.movimenti.map((m: Movimento) => ({ id: m.id, data: m.data, importo: m.importo, tipo: m.tipo, metodo: m.metodo || metodi[0], categoria: m.categoria || 'Altro', nota: str(m.nota) ? m.nota : '', ...(typeof m.chiuso === 'boolean' && { chiuso: m.chiuso }), ...(tipoDaLavoro(m.tipo) && lavoroPulito(m.lavoro) && { lavoro: lavoroPulito(m.lavoro) }) })),
    note: o.note,
    impostazioni: { metodi, categorie: [...parole].map(([nome, parole]) => ({ nome, parole })), ...(budget && { budget }) },
  }
}

// Una cella che inizia così in Excel diventa una formula: un apostrofo davanti la lascia testo; importando se ne toglie uno.
const cella = (x: string) => {
  const v = /^'*[=+\-@\t\r]/.test(x) ? `'${x}` : x
  return /[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}
const senzaApice = (v: string) => v.replace(/^'(?='*[=+\-@\t\r])/, '')

/**
 * Per Excel e LibreOffice in italiano: BOM (accenti giusti), punto e virgola, virgola decimale.
 * I sei campi di base più quelli del lavoro: `chiuso` e budget viaggiano solo nel backup JSON.
 */
const decimale = (cent: number) => (cent / 100).toFixed(2).replace('.', ',')

export const toCsv = (movs: Movimento[]) =>
  '\uFEFF' +
  [[...CAMPI, ...CAMPI_LAVORO].join(';')]
    .concat([...movs].sort((a, b) => a.data.localeCompare(b.data)).map((m) => {
      const l = m.lavoro ?? {}
      return [m.data, decimale(m.importo), ...[m.tipo, m.metodo, m.categoria, m.nota, l.nome ?? ''].map(cella), l.ore ? oreTesto(l.ore) : '', l.paga ? decimale(l.paga) : '', l.dal ?? '', l.al ?? ''].join(';')
    }))
    .join('\n')

function righeCsv(s: string, sep: string): string[][] {
  const righe: string[][] = []
  let r: string[] = [], c = '', q = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (q) {
      if (ch === '"' && s[i + 1] === '"') (c += '"'), i++
      else if (ch === '"') q = false
      else c += ch
    } else if (ch === '"' && c === '') q = true // le virgolette aprono solo a inizio cella: TV 32" resta testo
    else if (ch === sep) (r.push(c), (c = ''))
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      r.push(c), righe.push(r), (r = []), (c = '')
    } else c += ch
  }
  if (q) throw new Error('Virgolette non chiuse nel CSV')
  if (c || r.length) (r.push(c), righe.push(r))
  return righe.filter((x) => x.some(Boolean))
}

/** CSV nel formato di toCsv, o in quelli vecchi a sei colonne (`;` o `,`). Una riga non valida -> errore: nessun import parziale. */
export function fromCsv(s: string): Movimento[] {
  const t = s.replace(/^\uFEFF/, '')
  const sep = /^[^\n\r]*;/.test(t) && !/^[^\n\r]*,/.test(t) ? ';' : ',' // Excel italiano salva con il punto e virgola
  const [head, ...righe] = righeCsv(t, sep)
  const colonne = [CAMPI, [...CAMPI, ...CAMPI_LAVORO]].find((c) => head?.join() === c.join())?.length
  if (!colonne) throw new Error('Intestazione CSV non valida')
  return righe.map((r, i) => {
    // Excel può lasciare fuori le celle vuote in fondo alle colonne del lavoro
    if (colonne === CAMPI.length ? r.length !== colonne : r.length < CAMPI.length || r.length > colonne) throw new Error(`Riga ${i + 2}: servono ${colonne} colonne, ne ho trovate ${r.length} (virgole nel testo vanno tra virgolette)`)
    const imp = aCentesimi(r[1] ?? '')
    if (!dataValida(r[0]) || !imp || !TIPI.includes(r[2] as Tipo) || !r[3]?.trim()) throw new Error(`Riga ${i + 2} non valida`)
    const [nome = '', ore = '', paga = '', dal = '', al = ''] = r.slice(CAMPI.length).map((x) => x.trim())
    // qui il file è scritto anche a mano: un campo sbagliato si segnala, non si scarta in silenzio
    if ((ore && !leggiOre(ore)) || (paga && !aCentesimi(paga)) || (dal && !dataValida(dal)) || (al && !dataValida(al)) || (dal && al && dal > al) || ((nome || ore || paga || dal || al) && !tipoDaLavoro(r[2] as Tipo))) throw new Error(`Riga ${i + 2}: dati del lavoro non validi`)
    const lavoro = lavoroPulito({ nome: senzaApice(nome), ore: leggiOre(ore), paga: aCentesimi(paga), dal, al })
    return { id: uid(), data: r[0], importo: imp, tipo: r[2] as Tipo, metodo: senzaApice(r[3]).trim(), categoria: senzaApice(r[4]).trim() || 'Altro', nota: senzaApice(r[5]), ...(Object.keys(lavoro!).length && { lavoro }) }
  })
}

export const stessoNome = (a: string, b: string) => norm(a.trim()) === norm(b.trim())

/** Aggiunge i movimenti del CSV. Metodi e categorie già esistenti (anche con maiuscole diverse) vengono riusati, quelli mancanti creati; il resto delle impostazioni non cambia. */
export function unisciCsv(d: Dati, nuovi: Movimento[]): Dati {
  const metodi = [...d.impostazioni.metodi]
  const categorie = [...d.impostazioni.categorie]
  const chiave = (x: string) => norm(x.trim())
  // al contrario: fra due nomi equivalenti vince il primo dell'elenco
  const perMetodo = new Map(metodi.map((x) => [chiave(x), x] as const).reverse())
  const perCategoria = new Map(categorie.map((c) => [chiave(c.nome), c.nome] as const).reverse())
  const movimenti = nuovi.map((m) => {
    const [km, kc] = [chiave(m.metodo), chiave(m.categoria)]
    if (!perMetodo.has(km)) perMetodo.set(km, m.metodo), metodi.push(m.metodo)
    if (!perCategoria.has(kc)) perCategoria.set(kc, m.categoria), categorie.push({ nome: m.categoria, parole: [] })
    return { ...m, metodo: perMetodo.get(km)!, categoria: perCategoria.get(kc)! }
  })
  return { ...d, movimenti: [...d.movimenti, ...movimenti], impostazioni: { ...d.impostazioni, metodi, categorie } }
}
