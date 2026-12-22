import { dataValida } from './date'
import { uid } from './id'
import { aCentesimi } from './money'
import { TIPI, type Dati, type Movimento, type Tipo } from './types'

export const toJson = (d: Dati) => JSON.stringify({ versione: 1, ...d }, null, 2)

const str = (x: unknown): x is string => typeof x === 'string'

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
    !imp || !Array.isArray(imp.metodi) || !imp.metodi.length || !imp.metodi.every((m: unknown) => str(m) && m) ||
    !Array.isArray(imp.categorie) || !imp.categorie.length || !imp.categorie.every((c: any) => c && str(c.nome) && c.nome && Array.isArray(c.parole) && c.parole.every(str))
  )
    throw new Error('File non valido')
  const ids = new Set<string>()
  for (const m of o.movimenti) {
    if (!m || !str(m.id) || !m.id || ids.has(m.id) || !dataValida(m.data) || !Number.isInteger(m.importo) || m.importo <= 0 || !TIPI.includes(m.tipo) || !str(m.metodo) || !str(m.categoria))
      throw new Error('Movimento non valido nel file')
    ids.add(m.id)
  }
  return {
    movimenti: o.movimenti.map((m: Movimento) => ({ id: m.id, data: m.data, importo: m.importo, tipo: m.tipo, metodo: m.metodo, categoria: m.categoria, nota: str(m.nota) ? m.nota : '' })),
    note: o.note,
    impostazioni: { metodi: imp.metodi, categorie: imp.categorie.map((c: any) => ({ nome: c.nome, parole: c.parole })) },
  }
}

const cella = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

export const toCsv = (movs: Movimento[]) =>
  ['data,importo,tipo,metodo,categoria,nota']
    .concat([...movs].sort((a, b) => a.data.localeCompare(b.data)).map((m) => [m.data, (m.importo / 100).toFixed(2), m.tipo, m.metodo, m.categoria, m.nota].map(cella).join(',')))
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

/** CSV nel formato di toCsv (anche con BOM di Excel). Una riga non valida -> errore: nessun import parziale. */
export function fromCsv(s: string): Movimento[] {
  const t = s.replace(/^\uFEFF/, '')
  const sep = /^[^\n\r]*;/.test(t) && !/^[^\n\r]*,/.test(t) ? ';' : ',' // Excel italiano salva con il punto e virgola
  const [head, ...righe] = righeCsv(t, sep)
  if (!head || head.join(',') !== 'data,importo,tipo,metodo,categoria,nota') throw new Error('Intestazione CSV non valida')
  return righe.map((r, i) => {
    if (r.length !== 6) throw new Error(`Riga ${i + 2}: servono 6 colonne, ne ho trovate ${r.length} (virgole nel testo vanno tra virgolette)`)
    const imp = aCentesimi(r[1] ?? '')
    if (!dataValida(r[0]) || !imp || !TIPI.includes(r[2] as Tipo) || !r[3]?.trim()) throw new Error(`Riga ${i + 2} non valida`)
    return { id: uid(), data: r[0], importo: imp, tipo: r[2] as Tipo, metodo: r[3], categoria: r[4] || 'Altro', nota: r[5] ?? '' }
  })
}
