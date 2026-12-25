import { describe, expect, it } from 'vitest'
import { IMPOSTAZIONI_DEFAULT } from './types'
import { estraiSpese, speseNuove } from './voce'

const leggi = (t: string) => estraiSpese(t, IMPOSTAZIONI_DEFAULT, '2026-12-25')
const brevi = (t: string) => leggi(t).spese.map((s) => [s.importo, s.nota])

describe('spese dette a voce', () => {
  it('più spese, metodo e data per tutta la frase', () => {
    const { spese } = leggi('Ho speso 12 euro e 50 al bar e 20 di benzina con la carta, ieri')
    expect(spese.map((s) => [s.importo, s.nota, s.metodo, s.data, s.tipo])).toEqual([
      [1250, 'bar', 'Carta', '2026-12-24', 'uscita'],
      [2000, 'benzina', 'Carta', '2026-12-24', 'uscita'],
    ])
  })

  it.each([
    ['pizza 8 euro e birra 5 euro', [[800, 'pizza'], [500, 'birra']]],
    ['pizza 8 euro birra 5 euro', [[800, 'pizza'], [500, 'birra']]],
    ['8 euro di pizza 5 euro di birra', [[800, 'pizza'], [500, 'birra']]],
    ['12 euro e 50 centesimi di pranzo', [[1250, 'pranzo']]],
    ['10 euro e 20 di benzina', [[1000, ''], [2000, 'benzina']]],
    ['due euro di caffè', [[200, 'caffè']]],
    ['alle 8 ho speso 5 euro di colazione', [[500, 'colazione']]],
    ['2 caffè 3 euro', [[300, '2 caffè']]],
    ['pane e salame 5 euro', [[500, 'pane salame']]],
    ['€12,50 pranzo', [[1250, 'pranzo']]],
    ['1.200 euro di assicurazione', [[120000, 'assicurazione']]],
    ['Ho speso 5 euro al bar e ho visto Marco.', [[500, 'bar']]],
    ['stamattina colazione 2 euro e 80, a pranzo 11 euro', [[280, 'colazione'], [1100, 'pranzo']]],
    ['ho speso 5 euro in contanti per il pane e 30 con la carta per la spesa', [[500, 'pane'], [3000, 'spesa']]],
    ['ho comprato un regalo da 30 euro', [[3000, 'regalo']]],
    ['ho speso circa 10 euro al bar', [[1000, 'bar']]],
  ])('%s', (testo, atteso) => expect(brevi(testo)).toEqual(atteso))

  it.each(['', 'ho preso 2 caffè', 'sono andato a correre per 5 km', 'ho lavorato dalle 8 alle 12'])('nessuna spesa: "%s"', (t) =>
    expect(leggi(t)).toEqual({ spese: [], saltate: 0 }))

  it.each(['ho ricevuto 50 euro da Marco', 'devo 10 euro a Luca', 'mi hanno pagato 80 euro', 'ho investito 100 euro'])('non è una spesa: "%s"', (t) =>
    expect(leggi(t)).toEqual({ spese: [], saltate: 1 }))

  it('giorno detto a parole', () => {
    expect(leggi('ho fatto 50 euro di benzina il 3 dicembre').spese.map((s) => [s.data, s.nota])).toEqual([['2026-12-03', 'benzina']])
    expect(leggi('ieri sera pizza 18 euro').spese.map((s) => [s.data, s.nota])).toEqual([['2026-12-24', 'pizza']])
  })

  it('un prestito non è una spesa', () => expect(leggi('ho dato 20 euro a Luca che me li ridà')).toEqual({ spese: [], saltate: 1 }))

  it('"al lavoro" resta un’uscita', () => expect(leggi('3 euro alla macchinetta al lavoro').spese[0].tipo).toBe('uscita'))

  it('non raddoppia le spese già inserite, ma due uguali restano due', () => {
    const { spese } = leggi('1 euro di caffè e 1 euro di caffè')
    expect(speseNuove(spese, [])).toHaveLength(2)
    expect(speseNuove(spese, [{ id: 'a', ...spese[0] }])).toHaveLength(1)
    expect(speseNuove(spese, spese.map((s, i) => ({ id: String(i), ...s })))).toHaveLength(0)
  })
})
