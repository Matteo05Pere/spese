import { describe, expect, it } from 'vitest'
import { daDareAperti, daFoglio, importoTesto, speseCorrenti, testoSalvata, validaFoglio, type ValoriFoglio } from './oggi'
import { ordina } from './ordina'
import type { Movimento } from './types'

const mv = (o: Partial<Movimento>): Movimento => ({ id: 'x', data: '2026-12-22', importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const v = (o: Partial<ValoriFoglio> = {}): ValoriFoglio => ({ importo: '12,50', tipo: 'uscita', metodo: 'Carta', categoria: 'Altro', data: '2026-12-22', nota: ' pizza ', chiuso: false, ...o })

describe('speseCorrenti', () => {
  const movs = [
    mv({ importo: 1, data: '2026-12-21' }), // lunedì
    mv({ importo: 10, data: '2026-12-20' }), // domenica prima
    mv({ importo: 100, data: '2026-11-30' }),
    mv({ importo: 1000, tipo: 'entrata' }),
    mv({ importo: 10000, tipo: 'da_dare' }),
    mv({ importo: 100000, data: '2027-01-01' }),
  ]
  it('settimana da lunedì, solo uscite', () => expect(speseCorrenti(movs, '2026-12-22')).toEqual({ settimana: 1, mese: 11 }))
  it('di domenica la settimana è quella che finisce', () => expect(speseCorrenti(movs, '2026-12-20')).toEqual({ settimana: 10, mese: 11 }))
  it('settimana a cavallo di due mesi e di due anni', () => {
    expect(speseCorrenti(movs, '2026-12-01')).toEqual({ settimana: 100, mese: 11 })
    expect(speseCorrenti(movs, '2026-12-31')).toEqual({ settimana: 100000, mese: 11 })
  })
})

it('daDareAperti: tutte le date, senza i saldati', () =>
  expect(daDareAperti([mv({ tipo: 'da_dare', data: '2025-01-01' }), mv({ tipo: 'da_dare', chiuso: true }), mv({ tipo: 'da_dare', chiuso: false, importo: 50 }), mv({})])).toEqual({ numero: 2, totale: 150 }))

describe('foglio', () => {
  it('validazione', () => {
    expect(validaFoglio(v())).toBeNull()
    expect(validaFoglio(v({ importo: '1.234,56' }))).toBeNull()
    expect(validaFoglio(v({ importo: ' ' }))?.testo).toMatch(/^Scrivi/)
    for (const importo of ['0', 'abc', '-5', '1,234']) expect(validaFoglio(v({ importo }))?.campo).toBe('importo')
    expect(validaFoglio(v({ data: '' }))?.campo).toBe('data')
  })
  it('costruisce il movimento', () => {
    expect(daFoglio({}, v({ importo: '1.234,56' }), 'n')).toEqual({ id: 'n', data: '2026-12-22', importo: 123456, tipo: 'uscita', metodo: 'Carta', categoria: 'Altro', nota: 'pizza' })
  })
  it('chiuso solo per i "da dare" e conserva i campi sconosciuti', () => {
    expect(daFoglio({ id: 'a', futuro: 1 } as never, v({ tipo: 'da_dare', chiuso: true }), 'a')).toMatchObject({ chiuso: true, futuro: 1 })
    expect(daFoglio({ chiuso: true }, v({ tipo: 'uscita', chiuso: true }), 'a')).not.toHaveProperty('chiuso')
    expect(daFoglio({ chiuso: true }, v({ tipo: 'da_dare' }), 'a')).not.toHaveProperty('chiuso')
  })
  it('l’importo riaperto e risalvato non cambia', () => {
    for (const c of [1, 10, 150, 100000, 123456789]) expect(daFoglio({}, v({ importo: importoTesto(c) }), 'a').importo).toBe(c)
    expect(importoTesto(undefined)).toBe('')
  })
})

it('annulla: il movimento ripristinato torna al suo posto', () => {
  const l = ['a', 'b', 'c'].map((id) => mv({ id }))
  expect(ordina([...l.filter((m) => m.id !== 'b'), l[1]])).toEqual(ordina(l))
})

it('testo dell’avviso', () => {
  expect(testoSalvata(false, true, '2026-12-22', '2026-12-22')).toBe('Salvata')
  expect(testoSalvata(false, false, '2026-12-21', '2026-12-22')).toBe('Aggiunta a lun 21 dic')
  expect(testoSalvata(true, false, '2025-12-21', '2026-12-22')).toBe('Spostata a dom 21 dic 2025')
})
