import { describe, expect, it } from 'vitest'
import { intervallo, type Periodo } from './analisi'
import { stileCategoria } from './categorie-stile'
import { dataBreve, dataEstesa, euro, euroBreve, importoConSegno, intestazioneGiorno, meseBreve } from './format'
import { categoriaImparata, frequenti } from './frequenti'
import { ordina } from './ordina'
import { dataNuovo } from './stato'
import { IMPOSTAZIONI_DEFAULT, type Movimento } from './types'

const mv = (o: Partial<Movimento>): Movimento => ({ id: Math.random().toString(), data: '2026-12-22', importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const sp = (s: string) => s.replace(/\u00a0/g, ' ')
const O = '2026-12-22' // martedì

describe('formati', () => {
  it('euro: migliaia sempre col punto, segno meno tipografico', () => {
    expect(sp(euro(123456))).toBe('1.234,56 €')
    expect(sp(euro(-469000))).toBe('−4.690,00 €')
    expect(euroBreve(1250)).toBe('12,50')
    expect(euroBreve(123456)).toBe('1.235')
  })
  it('segno per tipo', () => {
    expect(sp(importoConSegno(mv({ tipo: 'entrata' })))).toBe('+1,00 €')
    expect(sp(importoConSegno(mv({})))).toBe('−1,00 €')
    expect(sp(importoConSegno(mv({ tipo: 'da_dare' })))).toBe('1,00 €')
  })
  it('date', () => {
    expect(dataBreve(O, O)).toBe('mar 22 dic')
    expect(dataBreve('2025-12-22', O)).toBe('lun 22 dic 2025')
    expect(dataEstesa(O)).toBe('22 dicembre 2026')
    expect(meseBreve('2026-06', O)).toBe('giu')
    expect(meseBreve('2025-06', O)).toBe('giu 2025')
    expect(['2026-12-22', '2026-12-21', '2026-12-20'].map((g) => intestazioneGiorno(g, O))).toEqual(['Oggi · mar 22 dic', 'Ieri · lun 21 dic', 'Dom 20 dic'])
  })
})

it('ordina: data, poi id, dal più recente, senza modificare la lista', () => {
  const l = [mv({ id: 'a' }), mv({ id: 'c', data: '2026-12-01' }), mv({ id: 'b' })]
  expect(ordina(l).map((m) => m.id)).toEqual(['b', 'a', 'c'])
  expect(l[0].id).toBe('a')
})

describe('categorie', () => {
  it('tutte quelle predefinite hanno uno stile proprio', () =>
    expect(new Set(IMPOSTAZIONI_DEFAULT.categorie.map((c) => stileCategoria(c.nome).emoji)).size).toBe(IMPOSTAZIONI_DEFAULT.categorie.length))
  it('quelle nuove sono stabili, anche con nomi strani', () => {
    expect(stileCategoria('Palestra')).toEqual(stileCategoria(' palestra '))
    for (const n of ['', 'constructor', '🐶']) expect(stileCategoria(n).chiaro).toMatch(/^#/)
  })
})

it('data proposta per un movimento nuovo', () => {
  expect(dataNuovo('Oggi', 'mese', '2026-12-10', '2026-12', O)).toBe('2026-12-10')
  expect(dataNuovo('Calendario', 'mese', '2026-12-10', '2026-12', O)).toBe('2026-12-10')
  expect(dataNuovo('Calendario', 'mese', '2026-11-10', '2026-12', O)).toBe(O)
  expect(dataNuovo('Calendario', 'mese', O, '2026-03', O)).toBe('2026-03-01')
  expect(dataNuovo('Calendario', 'anno', '2026-12-10', '2026-12', O)).toBe(O)
  expect(dataNuovo('Movimenti', 'mese', '2026-12-10', '2026-12', O)).toBe(O)
})

it('intervallo dei periodi', () => {
  const p = (tipo: Periodo['tipo'], oggi = O) => intervallo({ tipo, mese: '2026-02', anno: 2025, da: '2026-01-05', a: '2026-01-09' }, oggi, [mv({ data: '2026-03-04' }), mv({ data: '2027-01-02' })])
  expect(p('settimana')).toEqual({ da: '2026-12-21', a: '2026-12-27' })
  expect(p('settimana', '2026-12-27').da).toBe('2026-12-21') // domenica
  expect(p('mese')).toEqual({ da: '2026-02-01', a: '2026-02-28' })
  expect(p('mese-scorso', '2026-01-31')).toEqual({ da: '2025-12-01', a: '2025-12-31' })
  expect(p('ultimi-30')).toEqual({ da: '2026-11-23', a: O })
  expect(p('anno')).toEqual({ da: '2025-01-01', a: '2025-12-31' })
  expect(p('tutto')).toEqual({ da: '2026-03-04', a: '2027-01-02' })
  expect(p('personalizzato')).toEqual({ da: '2026-01-05', a: '2026-01-09' })
})

it('frequenti: almeno 3 usi, valori dell’ultimo', () => {
  const caffe = (id: string, importo: number) => mv({ id, importo, nota: id === '3' ? 'Caffè' : 'caffe' })
  const pizza = [mv({ nota: 'pizza' }), mv({ nota: 'pizza' })]
  expect(frequenti([caffe('1', 100), caffe('3', 150), caffe('2', 120), ...pizza], O)).toEqual([{ tipo: 'uscita', importo: 150, metodo: 'Contanti', categoria: 'Altro', nota: 'Caffè' }])
})

it('categoria imparata: la più usata con la stessa nota e lo stesso tipo', () => {
  const l = [mv({ nota: 'Tabacchi', categoria: 'Shopping' }), mv({ nota: 'tabacchi', categoria: 'Shopping' }), mv({ nota: 'tabacchi' })]
  expect(categoriaImparata(l, ' TABACCHI', 'uscita', ['Altro', 'Shopping'])).toBe('Shopping')
  expect(categoriaImparata(l, 'tabacchi', 'uscita', ['Altro'])).toBe('Altro')
  expect(categoriaImparata(l, 'tabacchi', 'entrata', ['Altro'])).toBeNull()
  expect(categoriaImparata(l, 'tabac', 'uscita', ['Altro'])).toBeNull()
})
