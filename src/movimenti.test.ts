import { describe, expect, it } from 'vitest'
import { filtra } from './calc'
import { dateInvertite, datePeriodo, etichettaPeriodo, filtriAttivi, meseAttivo, periodoAttivo } from './components/Filtri'
import { cercaDiario, evidenzia, nomeCsv, primiGiorni } from './screens/Movimenti'
import type { Movimento } from './types'

const O = '2026-12-22' // martedì
let n = 0
const mv = (data: string, o: Partial<Movimento> = {}): Movimento => ({ id: `m${n++}`, data, importo: 100, tipo: 'uscita', metodo: 'Carta', categoria: 'Altro', nota: '', ...o })

describe('periodi rapidi', () => {
  it('danno Dal/Al e vengono riconosciuti', () => {
    expect(datePeriodo('oggi', O)).toEqual({ da: O, a: O })
    expect(datePeriodo('settimana', O)).toEqual({ da: '2026-12-21', a: '2026-12-27' })
    expect(datePeriodo('mese-scorso', O)).toEqual({ da: '2026-11-01', a: '2026-11-30' })
    for (const p of ['oggi', 'settimana', 'mese', 'mese-scorso', 'ultimi-30', 'anno', 'tutto'] as const) expect(periodoAttivo(datePeriodo(p, O), O)).toBe(p)
    expect(periodoAttivo({ da: '2026-03-02', a: '2026-03-31' }, O)).toBeUndefined()
  })
  it('"Tutto" toglie i limiti ma non gli altri filtri', () => {
    expect(filtra([mv('2030-01-01')], { da: O, a: O, ...datePeriodo('tutto', O) })).toHaveLength(1)
    expect({ categoria: 'Benzina', da: O, ...datePeriodo('tutto', O) }).toMatchObject({ categoria: 'Benzina', da: undefined })
  })
  it('le benzine di marzo', () => {
    const movs = [mv('2026-03-01', { categoria: 'Benzina' }), mv('2026-03-31', { categoria: 'Benzina' }), mv('2026-03-10'), mv('2026-04-01', { categoria: 'Benzina' })]
    const f = { ...datePeriodo('mese', O, '2026-03'), categoria: 'Benzina' }
    expect(filtra(movs, f)).toHaveLength(2)
    expect(meseAttivo(f, O)).toBe('2026-03')
    expect(filtriAttivi(f, O).map((x) => x.testo)).toEqual(['marzo 2026', 'Benzina'])
  })
  it('etichette degli intervalli liberi', () => {
    expect(etichettaPeriodo({ da: '2026-03-02' }, O)).toBe('dal lun 2 mar')
    expect(etichettaPeriodo({ da: '2026-03-02', a: '2026-03-03' }, O)).toBe('dal lun 2 mar al mar 3 mar')
    expect(etichettaPeriodo({ da: '2026-03-02', a: '2026-03-02' }, O)).toBe('lun 2 mar')
    expect([dateInvertite({ da: O, a: '2026-01-01' }), dateInvertite({ da: O }), dateInvertite({ da: O, a: O })]).toEqual([true, false, false])
  })
})

it('togliere un chip lascia gli altri filtri; spazi e valori vuoti non contano', () => {
  const [testo, categoria] = filtriAttivi({ testo: ' pizza ', categoria: 'Altro', da: '', metodo: '' }, O)
  expect(testo.testo).toBe('“pizza”')
  expect(filtriAttivi(testo.senza, O).map((x) => x.testo)).toEqual(['Altro'])
  expect(filtriAttivi(categoria.senza, O).map((x) => x.testo)).toEqual(['“pizza”'])
  expect(filtriAttivi({ testo: '  ' }, O)).toEqual([])
})

it('primiGiorni non taglia mai una giornata', () => {
  const l = [mv('2026-12-22'), mv('2026-12-22'), mv('2026-12-20'), mv('2026-12-20'), mv('2026-12-01')]
  expect(primiGiorni(l, 2)).toEqual({ mostrati: l.slice(0, 4), restanti: 1 })
  expect(primiGiorni(l, 30)).toEqual({ mostrati: l, restanti: 0 })
  expect(primiGiorni([], 30)).toEqual({ mostrati: [], restanti: 0 })
})

describe('diario', () => {
  const note = { '2026-12-01': 'Cena da Nicolò', '2026-12-20': 'NICOLO al mare', '2025-01-01': 'nicolò', '2026-12-05': 'altro' }
  it('cerca senza accenti né maiuscole, nel periodo, dal più recente', () => {
    expect(cercaDiario(note, { testo: ' nicolo ' })).toEqual(['2026-12-20', '2026-12-01', '2025-01-01'])
    expect(cercaDiario(note, { testo: 'nicolò', da: '2026-12-01', a: '2026-12-19' })).toEqual(['2026-12-01'])
    expect(cercaDiario(note, { testo: ' ' })).toEqual([])
  })
  it('evidenzia il testo originale, anche con accenti scomposti', () => {
    expect(evidenzia('Cena da Nicolò, bene', 'nicolo')).toEqual(['Cena da ', 'Nicolò', ', bene'])
    expect(evidenzia('un caffe\u0300 al bar', 'caffè')).toEqual(['un ', 'caffe\u0300', ' al bar'])
    expect(evidenzia('niente', 'x')).toEqual(['niente', '', ''])
  })
  it('per parole: ordine libero, mese dalla data, evidenziata la prima parola intera', () => {
    expect(cercaDiario(note, { testo: 'mare di nicolò' })).toEqual(['2026-12-20'])
    expect(cercaDiario(note, { testo: 'nicolò di gennaio' })).toEqual(['2025-01-01'])
    expect(cercaDiario(note, { testo: 'colo' })).toEqual([])
    expect(evidenzia('uscita per sci e mare', 'mare sci')).toEqual(['uscita per ', 'sci', ' e mare'])
    expect(evidenzia('costa 5 € circa', '€')).toEqual(['costa 5 ', '€', ' circa'])
  })
  it('accorcia le note lunghe attorno al trovato', () => {
    const [prima, trovato, dopo] = evidenzia(`${'a'.repeat(300)} mare ${'b'.repeat(300)}`, 'mare')
    expect([prima, trovato, dopo]).toEqual([`…${'a'.repeat(39)} `, 'mare', ` ${'b'.repeat(99)}…`])
  })
})

it('nome del CSV con il periodo', () => {
  expect([{}, { da: O }, { a: O }, { da: O, a: O }, { da: '2026-03-01', a: '2026-03-31' }].map(nomeCsv)).toEqual([
    'spese_tutto.csv', 'spese_dal-2026-12-22.csv', 'spese_fino-al-2026-12-22.csv', 'spese_2026-12-22.csv', 'spese_2026-03-01_2026-03-31.csv',
  ])
})
