import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { filtra, totali } from './calc'
import { conCategoria, filtriAttivi } from './components/Filtri'
import { RiquadroTotali } from './components/RiquadroTotali'
import { parseRapido, proponiCategoria } from './parse'
import { daCronologia } from './stato'
import { leggiTema, mediaMeta } from './tema'
import { IMPOSTAZIONI_DEFAULT, type Movimento } from './types'

const O = '2026-12-22'
const mv = (o: Partial<Movimento> = {}): Movimento => ({ id: Math.random().toString(), data: O, importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })

describe('voce di cronologia', () => {
  it('il Calendario riporta vista, mese e anno', () =>
    expect(daCronologia({ sezione: 'Calendario', vista: 'anno', mese: '2026-03', anno: 2025 })).toEqual({ sezione: 'Calendario', calendario: { vista: 'anno', mese: '2026-03', anno: 2025 } }))
  it('valori mancanti o rovinati: solo la sezione, o Oggi', () => {
    for (const x of [null, undefined, {}, { sezione: 'Elenco' }]) expect(daCronologia(x)).toEqual({ sezione: 'Oggi' })
    for (const x of [{}, { vista: 'mese', mese: '2026-13', anno: 2026 }, { vista: 'x', mese: '2026-01', anno: 2026 }, { vista: 'mese', mese: '2026-01' }]) expect(daCronologia({ sezione: 'Calendario', ...x })).toEqual({ sezione: 'Calendario' })
    expect(daCronologia({ sezione: 'Analisi', vista: 'mese', mese: '2026-01', anno: 2026 })).toEqual({ sezione: 'Analisi' })
  })
})

describe('proponiCategoria: stesso ordine nel foglio e nel campo rapido', () => {
  const cat = IMPOSTAZIONI_DEFAULT.categorie
  const casi: [string, Movimento[], string][] = [
    ['benzina', [], 'Benzina'], // mai usata prima
    ['Pieno BENZINA moto', [], 'Benzina'],
    ['pizza', [mv({ nota: 'Pizza', categoria: 'Uscite/bere' })], 'Uscite/bere'], // lo storico vince
    ['pizza', [mv({ nota: 'pizza' })], 'Caffè/cibo fuori'], // "Altro" imparato no
    ['tabacchi', [mv({ nota: 'tabacchi' })], 'Altro'],
    ['', [mv()], 'Altro'],
  ]
  it.each(casi)('%s', (nota, storico, attesa) => {
    expect(proponiCategoria(nota, 'uscita', cat, storico)).toBe(attesa)
    expect(parseRapido(`-5 ${nota}`, IMPOSTAZIONI_DEFAULT, O, O, storico)?.categoria).toBe(attesa)
  })
})

describe('filtri', () => {
  const movs = [mv({ categoria: 'Benzina' }), mv({ categoria: 'Regali' }), mv(), mv({ tipo: 'da_dare', chiuso: true }), mv({ tipo: 'da_dare' })]
  it('più categorie insieme, anche con `categoria`', () => {
    expect(filtra(movs, { categorie: ['Benzina', 'Regali'] })).toHaveLength(2)
    expect(filtra(movs, { categoria: 'Benzina' })).toHaveLength(1)
    expect(filtra(movs, { categoria: 'Benzina', categorie: ['Regali'] })).toHaveLength(2)
    expect(filtra(movs, { categorie: [] })).toHaveLength(5)
  })
  it('"da dare" aperti: senza i saldati', () => {
    expect(filtra(movs, { tipo: 'da_dare' })).toHaveLength(2)
    expect(filtra(movs, { tipo: 'da_dare', aperti: true })).toEqual([movs[4]])
    const [chip] = filtriAttivi({ tipo: 'da_dare', aperti: true }, O)
    expect(chip.testo).toBe('Da dare aperti')
    expect(filtriAttivi(chip.senza, O)).toEqual([])
  })
  it('un tocco aggiunge la categoria, un altro la toglie; quella arrivata da Analisi resta', () => {
    const due = conCategoria({ categoria: 'Benzina', da: O }, 'Regali')
    expect(due).toEqual({ da: O, categoria: undefined, categorie: ['Benzina', 'Regali'] })
    expect(filtriAttivi(due, O).slice(1).map((x) => x.testo)).toEqual(['Benzina', 'Regali'])
    expect(conCategoria(conCategoria(due, 'Benzina'), 'Regali').categorie).toBeUndefined()
  })
})

it('RiquadroTotali non mostra gli importi a zero', () => {
  const testo = (m: Movimento[]) => renderToStaticMarkup(createElement(RiquadroTotali, { t: totali(m) })).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/\u00a0/g, ' ')
  expect(testo([])).toBe('|Uscite |0,00 €|')
  expect(testo([mv()])).toBe('|Uscite |1,00 €|Contanti: −1,00 €|')
  expect(testo([mv({ tipo: 'entrata', metodo: 'Carta', importo: 500 })])).toBe('|Entrate |5,00 €|Carta: +5,00 €|')
  expect(testo([mv(), mv({ tipo: 'entrata', importo: 500 }), mv({ tipo: 'da_dare' })])).toBe('|Entrate |5,00 €|Uscite |1,00 €|Saldo |4,00 €|Contanti: +5,00 € / −1,00 €|Da dare: 1,00 €|')
})

describe('tema', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('valore sconosciuto o localStorage bloccato = automatico', () => {
    for (const [v, atteso] of [['scuro', 'scuro'], ['chiaro', 'chiaro'], [null, 'auto'], ['blu', 'auto']]) {
      vi.stubGlobal('localStorage', { getItem: () => v })
      expect(leggiTema()).toBe(atteso)
    }
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bloccato') } })
    expect(leggiTema()).toBe('auto')
  })
  it('theme-color: con un tema forzato conta solo il suo', () => {
    expect([mediaMeta('chiaro', 'scuro'), mediaMeta('scuro', 'scuro')]).toEqual(['not all', 'all'])
    expect(mediaMeta('scuro', 'auto')).toBe('(prefers-color-scheme: dark)')
  })
})
