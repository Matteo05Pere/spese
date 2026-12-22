import { describe, expect, it } from 'vitest'
import { categorieConDelta, periodoPrecedente, serieCumulata, spostaPeriodo, statistiche, stimaFineMese, testoIntervallo, uscitePerMese, variazione, type Periodo } from './analisi'
import type { Movimento } from './types'

let n = 0
const mov = (data: string, importo: number, x: Partial<Movimento> = {}): Movimento => ({ id: `t${n++}`, data, importo, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...x })
const per = (tipo: Periodo['tipo'], x: Partial<Periodo> = {}): Periodo => ({ tipo, mese: '2026-12', anno: 2026, da: '2026-12-01', a: '2026-12-10', ...x })
const OGGI = '2026-12-22' // martedì

describe('periodoPrecedente', () => {
  it('mese in corso: a pari giorno; mese chiuso: intero', () => {
    expect(periodoPrecedente(per('mese'), OGGI)).toEqual({ da: '2026-11-01', a: '2026-11-22', fine: '2026-11-30' })
    expect(periodoPrecedente(per('mese-scorso'), OGGI)).toEqual({ da: '2026-10-01', a: '2026-10-31', fine: '2026-10-31' })
  })
  it('gennaio contro dicembre, 30 marzo contro febbraio', () => {
    expect(periodoPrecedente(per('mese', { mese: '2026-01' }), '2026-01-05')).toEqual({ da: '2025-12-01', a: '2025-12-05', fine: '2025-12-31' })
    expect(periodoPrecedente(per('mese', { mese: '2026-03' }), '2026-03-30')?.a).toBe('2026-02-28')
    expect(periodoPrecedente(per('mese', { mese: '2028-03' }), '2028-03-30')?.a).toBe('2028-02-29')
  })
  it('settimana, ultimi 30, personalizzato', () => {
    expect(periodoPrecedente(per('settimana'), OGGI)).toEqual({ da: '2026-12-14', a: '2026-12-15', fine: '2026-12-20' })
    expect(periodoPrecedente(per('ultimi-30'), OGGI)).toEqual({ da: '2026-10-24', a: '2026-11-22', fine: '2026-11-22' })
    expect(periodoPrecedente(per('personalizzato'), OGGI)).toEqual({ da: '2026-11-21', a: '2026-11-30', fine: '2026-11-30' })
  })
  it('anno, anche il 29 febbraio', () => {
    expect(periodoPrecedente(per('anno'), OGGI)).toEqual({ da: '2025-01-01', a: '2025-12-22', fine: '2025-12-31' })
    expect(periodoPrecedente(per('anno', { anno: 2028 }), '2028-02-29')?.a).toBe('2027-02-28')
  })
  it('nessun confronto per tutto, periodi futuri e date invertite', () => {
    expect(periodoPrecedente(per('tutto'), OGGI)).toBeNull()
    expect(periodoPrecedente(per('mese', { mese: '2027-02' }), OGGI)).toBeNull()
    expect(periodoPrecedente(per('personalizzato', { da: '2026-12-10', a: '2026-12-01' }), OGGI)).toBeNull()
  })
  it('cambio dell’ora legale: le settimane restano di 7 giorni', () => {
    expect(periodoPrecedente(per('settimana'), '2026-03-31')).toEqual({ da: '2026-03-23', a: '2026-03-24', fine: '2026-03-29' })
    expect(periodoPrecedente(per('settimana'), '2026-10-26')).toEqual({ da: '2026-10-19', a: '2026-10-19', fine: '2026-10-25' })
  })
})

describe('spostaPeriodo', () => {
  it('mesi e anni', () => {
    expect(spostaPeriodo(per('mese', { mese: '2026-01' }), -1, OGGI)).toMatchObject({ tipo: 'mese', mese: '2025-12' })
    expect(spostaPeriodo(per('mese-scorso'), 1, OGGI)).toMatchObject({ tipo: 'mese', mese: '2026-12' })
    expect(spostaPeriodo(per('anno'), -1, OGGI)).toMatchObject({ tipo: 'anno', anno: 2025 })
    expect(spostaPeriodo(per('tutto'), 1, OGGI)).toBeNull()
  })
  it('settimana indietro e ritorno riaccende "settimana"', () => {
    const prima = spostaPeriodo(per('settimana'), -1, OGGI)!
    expect(prima).toMatchObject({ tipo: 'personalizzato', da: '2026-12-14', a: '2026-12-20' })
    expect(spostaPeriodo(prima, 1, OGGI)?.tipo).toBe('settimana')
  })
})

it('testoIntervallo', () => {
  expect(testoIntervallo('2026-12-01', '2026-12-31', OGGI)).toBe('dicembre')
  expect(testoIntervallo('2028-02-01', '2028-02-29', OGGI)).toBe('febbraio 2028')
  expect(testoIntervallo('2025-01-01', '2025-12-31', OGGI)).toBe('2025')
  expect(testoIntervallo('2026-11-01', '2026-11-22', OGGI)).toBe('1–22 nov')
  expect(testoIntervallo('2026-11-30', '2026-12-06', OGGI)).toBe('30 nov – 6 dic')
  expect(testoIntervallo('2025-01-01', '2025-12-22', OGGI)).toBe('1 gen – 22 dic 2025')
  expect(testoIntervallo('2025-12-29', '2026-01-04', OGGI)).toBe('29 dic 2025 – 4 gen')
  expect(testoIntervallo('2026-12-22', '2026-12-22', OGGI)).toBe('22 dic')
})

describe('statistiche', () => {
  it('nessun dato o periodo prima dei dati', () => {
    expect(statistiche([], '2026-01-01', '2026-12-31', OGGI)).toBeNull()
    expect(statistiche([mov('2026-12-01', 100)], '2026-11-01', '2026-11-30', OGGI)).toBeNull()
  })
  it('nell’anno conta dal primo giorno con dati e non oltre oggi', () => {
    const movs = [mov('2026-12-13', 600), mov('2026-12-20', 400), mov('2026-12-30', 9999)]
    expect(statistiche(movs, '2026-01-01', '2026-12-31', OGGI)).toEqual({ da: '2026-12-13', a: OGGI, giorni: 10, media: 100, aZero: 8 })
  })
  it('se i dati iniziano prima, conta dall’inizio del periodo', () => {
    const movs = [mov('2026-05-25', 100), mov('2026-12-03', 2200)]
    expect(statistiche(movs, '2026-12-01', '2026-12-31', OGGI)).toMatchObject({ da: '2026-12-01', giorni: 22, media: 100, aZero: 21 })
  })
  it('un solo giorno; ora legale; anno bisestile', () => {
    expect(statistiche([mov(OGGI, 500)], '2026-12-01', '2026-12-31', OGGI)).toMatchObject({ giorni: 1, media: 500, aZero: 0 })
    expect(statistiche([mov('2026-03-01', 3100)], '2026-03-01', '2026-03-31', OGGI)).toMatchObject({ giorni: 31, media: 100 })
    expect(statistiche([mov('2026-10-01', 3100)], '2026-10-01', '2026-10-31', OGGI)).toMatchObject({ giorni: 31, media: 100 })
    expect(statistiche([mov('2028-01-01', 36600)], '2028-01-01', '2028-12-31', '2029-01-01')).toMatchObject({ giorni: 366, media: 100 })
  })
})

describe('stimaFineMese', () => {
  it('speso finora più la media per i giorni rimasti', () => {
    expect(stimaFineMese([mov('2026-11-01', 1), mov('2026-12-05', 2200)], '2026-12', OGGI)).toBe(3100)
  })
  it('dati iniziati a metà mese: solo i giorni con dati', () => {
    expect(stimaFineMese([mov('2026-12-13', 1000)], '2026-12', OGGI)).toBe(1900)
  })
  it('non scende sotto le spese già registrate con data futura', () => {
    expect(stimaFineMese([mov('2026-12-01', 2200), mov('2026-12-28', 50000)], '2026-12', OGGI)).toBe(52200)
  })
  it('niente stima: mese chiuso o futuro, ultimo giorno, meno di 7 giorni, nessun dato', () => {
    const movs = [mov('2026-11-01', 1000)]
    expect(stimaFineMese(movs, '2026-11', OGGI)).toBeNull()
    expect(stimaFineMese(movs, '2027-01', OGGI)).toBeNull()
    expect(stimaFineMese(movs, '2026-12', '2026-12-31')).toBeNull()
    expect(stimaFineMese(movs, '2026-12', '2026-12-06')).toBeNull()
    expect(stimaFineMese(movs, '2026-12', '2026-12-07')).toBe(0)
    expect(stimaFineMese([], '2026-12', OGGI)).toBeNull()
  })
})

it('serieCumulata: un valore al giorno, solo uscite', () => {
  const movs = [mov('2026-03-28', 100), mov('2026-03-29', 5, { tipo: 'entrata' }), mov('2026-03-30', 50), mov('2026-03-30', 25), mov('2026-04-02', 9)]
  expect(serieCumulata(movs, '2026-03-28', '2026-03-31')).toEqual([100, 100, 175, 175])
  expect(serieCumulata([], '2028-02-01', '2028-02-29')).toEqual(Array(29).fill(0))
  expect(serieCumulata(movs, '2026-04-02', '2026-04-01')).toEqual([])
})

it('variazione: niente percentuale se prima era zero o negativo', () => {
  expect(variazione(112, 100)).toEqual({ delta: 12, perc: 12 })
  expect(variazione(50, 0)).toEqual({ delta: 50, perc: null })
  expect(variazione(50, -100)).toEqual({ delta: 150, perc: null })
})

it('categorieConDelta: quota su tutto il periodo, confronto solo a pari giorno', () => {
  const pari = [mov('2026-12-01', 300, { categoria: 'Benzina' }), mov('2026-12-02', 100)]
  const tutti = [...pari, mov('2026-12-30', 400, { categoria: 'Benzina' }), mov('2026-12-03', 1, { tipo: 'entrata' })]
  const r = categorieConDelta(tutti, pari, [mov('2026-11-01', 200, { categoria: 'Benzina' })])
  expect(r).toEqual([
    { categoria: 'Benzina', totale: 700, perc: 87.5, v: { delta: 100, perc: 50 } },
    { categoria: 'Altro', totale: 100, perc: 12.5, v: { delta: 100, perc: null } },
  ])
  expect(categorieConDelta(pari, pari, null)[0].v).toBeNull()
  expect(categorieConDelta([], [], [])).toEqual([])
})

it('uscitePerMese: mesi vuoti compresi, per anno oltre i 24 mesi', () => {
  const movs = [mov('2025-12-31', 10), mov('2026-02-01', 20), mov('2026-02-02', 5, { tipo: 'entrata' })]
  expect(uscitePerMese(movs, '2025-12-31', '2026-02-28')).toEqual([{ chiave: '2025-12', uscite: 10 }, { chiave: '2026-01', uscite: 0 }, { chiave: '2026-02', uscite: 20 }])
  expect(uscitePerMese(movs, '2024-01-01', '2026-02-28')).toEqual([{ chiave: '2024', uscite: 0 }, { chiave: '2025', uscite: 10 }, { chiave: '2026', uscite: 20 }])
})
