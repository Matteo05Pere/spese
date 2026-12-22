import { addGiorni, fmtData, giorniNelMese, parseData } from './date'
import type { Movimento } from './types'

export type TipoPeriodo = 'settimana' | 'mese' | 'mese-scorso' | 'ultimi-30' | 'anno' | 'tutto' | 'personalizzato'
export interface Periodo {
  tipo: TipoPeriodo
  mese: string // YYYY-MM, usato da 'mese'
  anno: number // usato da 'anno'
  da: string // usati da 'personalizzato'
  a: string
}

const meseIntero = (m: string) => ({ da: `${m}-01`, a: `${m}-${giorniNelMese(+m.slice(0, 4), +m.slice(5))}` })

/** Primo e ultimo giorno del periodo, compresi. Può finire nel futuro (mese e anno in corso). */
export function intervallo(p: Periodo, oggi: string, movs: Movimento[]): { da: string; a: string } {
  const d = parseData(oggi)
  switch (p.tipo) {
    case 'settimana': {
      const da = addGiorni(oggi, -((d.getDay() + 6) % 7)) // da lunedì
      return { da, a: addGiorni(da, 6) }
    }
    case 'mese':
      return meseIntero(p.mese)
    case 'mese-scorso':
      return meseIntero(fmtData(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7))
    case 'ultimi-30':
      return { da: addGiorni(oggi, -29), a: oggi }
    case 'anno':
      return { da: `${p.anno}-01-01`, a: `${p.anno}-12-31` }
    case 'tutto':
      return movs.reduce((r, m) => ({ da: m.data < r.da ? m.data : r.da, a: m.data > r.a ? m.data : r.a }), { da: oggi, a: oggi })
    case 'personalizzato':
      return { da: p.da, a: p.a }
  }
}
