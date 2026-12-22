import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LineaCumulata } from './components/Grafici'
import { Heatmap } from './components/Heatmap'
import { nomiPeriodi, testoAvviso } from './oggi'
import { IMPOSTAZIONI_DEFAULT, type Movimento } from './types'

const O = '2026-12-22'
const mv = (o: Partial<Movimento> = {}): Movimento => ({ id: Math.random().toString(), data: O, importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const testo = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ').trim()

describe('nomi del riepilogo in Oggi', () => {
  it('oggi', () => expect(nomiPeriodi(O, O)).toEqual({ giorno: 'Speso oggi', settimana: 'Questa settimana', mese: 'Questo mese' }))
  it('altro giorno: settimana e mese sono i suoi', () => {
    expect(nomiPeriodi('2026-12-21', O)).toEqual({ giorno: 'Uscite del 21 dic', settimana: 'Questa settimana', mese: 'Questo mese' })
    expect(nomiPeriodi('2026-12-06', O)).toEqual({ giorno: 'Uscite del 6 dic', settimana: 'Settimana 30 nov – 6 dic', mese: 'Questo mese' })
    expect(nomiPeriodi('2025-11-10', O)).toEqual({ giorno: 'Uscite del 10 nov 2025', settimana: 'Settimana 10–16 nov 2025', mese: 'Novembre 2025' })
  })
  it('articolo: dell’1, dell’8, dell’11', () =>
    expect(['01', '08', '11', '10', '18'].map((g) => nomiPeriodi(`2026-12-${g}`, O).giorno)).toEqual(['Uscite dell’1 dic', 'Uscite dell’8 dic', 'Uscite dell’11 dic', 'Uscite del 10 dic', 'Uscite del 18 dic']))
})

describe('avviso dopo il salvataggio', () => {
  const imp = { ...IMPOSTAZIONI_DEFAULT, budget: { perCategoria: { Benzina: 10000 } } }
  const avviso = (o: Partial<Movimento>, prima: Movimento[] = []) => testoAvviso('Salvata', mv({ categoria: 'Benzina', ...o }), prima, imp, O).replace(/\u00a0/g, ' ')
  it('dice che cosa e quanto', () => {
    expect(avviso({ importo: 450, nota: 'caffè', categoria: 'Altro' })).toBe('Salvata: caffè 4,50 €')
    expect(avviso({ importo: 450, nota: 'x'.repeat(200), categoria: 'Altro' }).length).toBeLessThan(60)
  })
  it('budget della categoria: solo dall’80% in su', () => {
    expect(avviso({ importo: 7900 })).toBe('Salvata: Benzina 79,00 €')
    expect(avviso({ importo: 8500 })).toMatch(/ · budget Benzina all’85%$/)
    expect(avviso({ importo: 9000 })).toMatch(/ · budget Benzina al 90%$/)
    expect(avviso({ importo: 5000 }, [mv({ categoria: 'Benzina', importo: 7000 })])).toMatch(/ · budget Benzina superato di 20,00 €$/)
  })
  it('la modifica non conta due volte; niente budget per entrate e altri mesi', () => {
    expect(avviso({ id: 'a', importo: 5000 }, [mv({ id: 'a', categoria: 'Benzina', importo: 5000 })])).toBe('Salvata: Benzina 50,00 €')
    for (const o of [{ tipo: 'entrata' as const }, { data: '2026-11-30' }]) expect(avviso({ importo: 90000, ...o })).not.toContain('budget')
  })
})

it('cella del calendario: il nome comincia da ciò che si vede e ha il giorno della settimana', () => {
  const html = renderToStaticMarkup(createElement(Heatmap, { mese: '2026-12', movs: [mv({ data: '2026-12-01', importo: 1189 }), mv({ data: '2026-12-01', importo: 605, tipo: 'entrata' })], onGiorno: () => {} }))
  expect(html).not.toContain('aria-label="1 ')
  expect(testo(html)).toContain('1 11,89 +6,05 , martedì 1 dicembre: uscite 11,89 €, entrate 6,05 €')
})

it('legenda del grafico: `totale` (a pari giorno) vince sull’ultimo valore della serie', () => {
  const linea = (prima: { nome: string; valori: number[]; totale?: number }) =>
    testo(renderToStaticMarkup(createElement(LineaCumulata, { giorni: ['1', '2', '3'], ora: { nome: 'Dicembre', valori: [100, 200] }, prima })))
  expect(linea({ nome: 'Novembre', valori: [100, 300, 900], totale: 300 })).toContain('Novembre: 3,00 €')
  expect(linea({ nome: 'Novembre', valori: [100, 300, 900] })).toContain('Novembre: 9,00 €')
})
