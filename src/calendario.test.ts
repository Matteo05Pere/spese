import { describe, expect, it } from 'vitest'
import { celleMese, livello, mediaMensile, percento, variazione } from './components/Heatmap'
import { giornoPiuCaro, spostaMese, stimaFineMese } from './screens/Calendario'
import type { Movimento } from './types'

const mv = (data: string, importo: number, o: Partial<Movimento> = {}): Movimento => ({ id: `${data}-${importo}`, data, importo, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const O = '2026-12-22'

describe('livelli della heatmap', () => {
  const livelli = (s: number[]) => s.map((x) => livello(x, s))
  it('quartili dei giorni con spese', () => {
    expect(livelli([1, 2, 3, 4, 5, 6, 7, 8])).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
    expect(livelli([500])).toEqual([1])
    expect(livelli([500, 500, 500])).toEqual([1, 1, 1])
    expect(livello(0, [])).toBe(0)
    expect(livello(0, [500])).toBe(0)
  })
  it('una spesa enorme non appiattisce le altre', () => {
    expect(livelli([100, 200, 300, 40000])).toEqual([1, 2, 3, 4])
  })
})

describe('celle del mese', () => {
  const forma = (m: string) => {
    const c = celleMese(m)
    expect(c.every((r) => r.length === 7)).toBe(true)
    return [c.length, c[0].indexOf(`${m}-01`), c.flat().filter(Boolean).length]
  }
  it('settimana da lunedì, 28-31 giorni, bisestili', () => {
    expect(forma('2026-12')).toEqual([5, 1, 31]) // martedì
    expect(forma('2027-02')).toEqual([4, 0, 28]) // lunedì: quattro righe piene
    expect(forma('2028-02')).toEqual([5, 1, 29])
    expect(forma('2100-02')[2]).toBe(28)
    expect(forma('2026-03')).toEqual([6, 6, 31]) // domenica: sei righe
    expect(forma('2026-11')).toEqual([6, 6, 30])
  })
  it('mese prima e dopo, anche a cavallo d’anno', () => {
    expect(spostaMese('2026-01', -1)).toBe('2025-12')
    expect(spostaMese('2026-12', 1)).toBe('2027-01')
  })
})

describe('stima di fine mese', () => {
  it('ritmo attuale per i giorni del mese', () => {
    expect(stimaFineMese([mv('2026-12-01', 1000), mv('2026-12-10', 1200)], '2026-12', O)).toBe(3100)
  })
  it('solo mese corrente, dal terzo giorno e con uscite', () => {
    const m = [mv('2026-12-01', 1000)]
    expect(stimaFineMese(m, '2026-12', '2026-12-02')).toBeNull()
    expect(stimaFineMese(m, '2026-12', '2026-12-03')).toBe(10333)
    expect(stimaFineMese(m, '2026-12', '2027-01-05')).toBeNull()
    expect(stimaFineMese([mv('2026-12-01', 1000, { tipo: 'entrata' })], '2026-12', O)).toBeNull()
  })
  it('le spese con data futura non gonfiano il ritmo, ma la stima non scende sotto il registrato', () => {
    expect(stimaFineMese([mv('2026-12-01', 2200), mv('2026-12-30', 50000)], '2026-12', O)).toBe(52200)
  })
})

describe('confronti e medie', () => {
  it('periodo in corso: a pari giorno; periodo passato: intero', () => {
    const m = [mv('2026-10-05', 5000), mv('2026-11-10', 1000), mv('2026-11-28', 9000), mv('2026-12-22', 1120), mv('2026-12-30', 7000)]
    expect(variazione(m, '2026-12', '2026-11', O)).toBe(12)
    expect(variazione(m, '2026-11', '2026-10', O)).toBe(100)
    expect(variazione([mv('2025-12-22', 100), mv('2025-12-23', 900), mv('2026-01-01', 50)], '2026', '2025', O)).toBe(-50)
  })
  it('nessun confronto senza base o nel futuro', () => {
    expect(variazione([mv('2026-12-01', 100)], '2026-12', '2026-11', O)).toBeNull()
    expect(variazione([mv('2026-12-01', 100)], '2027-01', '2026-12', O)).toBeNull()
  })
  it('percentuali con segno', () => {
    expect([12, 0, -5].map(percento)).toEqual(['+12%', '0%', '−5%'])
  })
  it('media sui soli mesi con dati', () => {
    expect(mediaMensile([mv('2026-05-01', 1000), mv('2026-05-02', 1000), mv('2026-06-01', 4000)])).toEqual({ media: 3000, mesi: 2 })
    expect(mediaMensile([])).toEqual({ media: 0, mesi: 0 })
  })
  it('giorno più caro: somma del giorno, solo uscite, il primo a parità', () => {
    const m = [mv('2026-12-09', 700), mv('2026-12-03', 300), mv('2026-12-03', 400), mv('2026-12-04', 9000, { tipo: 'entrata' })]
    expect(giornoPiuCaro(m)).toEqual({ data: '2026-12-03', uscite: 700 })
    expect(giornoPiuCaro([m[3]])).toBeNull()
  })
})
