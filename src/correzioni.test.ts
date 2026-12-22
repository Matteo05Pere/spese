import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inizioAnno, nomeConfronto, periodoPrecedente, stimaFineMese, testoConfronto, variazione, type Periodo } from './analisi'
import { fromJson, toCsv, toJson, unisciCsv, fromCsv } from './backup'
import { giorniConBozza, leggiBozza, scriviBozza } from './bozze'
import { aggiungiVoce, eliminaVoce, rinominaNelFiltro, rinominaNellaBozza, rinominaVoce, seguiRinomine } from './budget'
import { filtra } from './calc'
import { aCentesimiModulo } from './money'
import { importoAmbiguo, parseRapido } from './parse'
import { apriCanale, type AvvisoSchede } from './schede'
import { idbStorage, memoryStorage, unisciNota, type Storage } from './storage'
import { IMPOSTAZIONI_DEFAULT as DEF, type Dati, type Movimento } from './types'

const O = '2026-12-22'
let n = 0
const mv = (o: Partial<Movimento> = {}): Movimento => ({ id: `c${n++}`, data: O, importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const D = (o: Partial<Dati> = {}): Dati => ({ movimenti: [], note: {}, impostazioni: structuredClone(DEF), ...o })
const p = (s: string, oggi = O) => parseRapido(s, DEF, oggi)

describe.each([['memoria', memoryStorage], ['indexeddb', () => idbStorage(`k${n++}`)]] as [string, () => Storage][])('Storage.trasforma e note: %s', (_, mk) => {
  it('riscrive solo ciò che cambia e restituisce i dati salvati', async () => {
    const s = mk()
    await s.replaceAll(D({ movimenti: [mv({ id: 'a' })], note: { [O]: 'x' } }))
    const r = await s.trasforma((d) => ({ ...d, note: { ...d.note, '2026-12-01': 'y' } }))
    expect(r).toEqual(await s.load())
    expect(r).toMatchObject({ movimenti: [{ id: 'a' }], note: { [O]: 'x', '2026-12-01': 'y' } })
  })
  it('un errore nella funzione non cambia nulla e non blocca le scritture dopo', async () => {
    const s = mk(), prima = await s.load()
    await expect(s.trasforma(() => { throw new Error('no') })).rejects.toThrow('no')
    expect(await s.load()).toEqual(prima)
    await s.putMovimento(mv())
    expect((await s.load()).movimenti).toHaveLength(1)
  })
  it('stesso nome aggiunto due volte insieme: una voce sola', async () => {
    const s = mk()
    await Promise.all(['Palestra', 'palestra '].map((x) => s.trasforma((d) => aggiungiVoce(d, 'categoria', x))))
    expect((await s.load()).impostazioni.categorie.filter((c) => /palestra/i.test(c.nome))).toHaveLength(1)
  })
  it('nota cambiata da un’altra scheda: restano entrambi i testi', async () => {
    const s = mk()
    expect(await s.putNota(O, 'testo di A', '')).toBe('testo di A')
    expect(await s.putNota(O, 'B', '')).toBe('testo di A\n\nB')
    expect(await s.putNota(O, 'B e altro', 'B')).toBe('testo di A\n\nB e altro')
    expect(await s.putNota(O, '', 'vecchia')).toBe('testo di A\n\nB e altro') // non si cancella ciò che non si è visto
    expect(await s.putNota(O, '', 'testo di A\n\nB e altro')).toBe('')
    expect((await s.load()).note).toEqual({})
  })
})

it('unisciNota è ripetibile e non duplica i prefissi', () => {
  expect(unisciNota('', 'A\n\nB', 'B')).toBe('A\n\nB')
  expect(unisciNota('', 'ciao', 'ciao mondo')).toBe('ciao mondo')
  expect(unisciNota('', 'ciao mondo', 'ciao')).toBe('ciao mondo')
  expect(unisciNota('x', 'x', 'y')).toBe('y')
  expect(unisciNota(undefined, 'x', 'y')).toBe('y')
})

describe('voci: controlli sui dati riletti', () => {
  it('elimina: non in uso, non l’ultima, non "Altro", non già sparita', () => {
    const d = D({ movimenti: [mv({ categoria: 'Benzina' })] })
    for (const [k, nome] of [['categoria', 'Benzina'], ['categoria', 'Altro'], ['categoria', 'Boh'], ['metodo', 'Contanti']] as const) expect(eliminaVoce(d, k, nome)).toBe(d)
    expect(eliminaVoce(d, 'metodo', 'Carta').impostazioni.metodi).toEqual(['Contanti'])
  })
  it('rinomina: niente se il nome vecchio non c’è più o il nuovo esiste già', () => {
    const d = D()
    expect(rinominaVoce(d, 'categoria', 'Boh', 'X')).toBe(d)
    expect(rinominaVoce(d, 'categoria', 'Benzina', 'regali')).toBe(d)
    expect(rinominaVoce(d, 'categoria', 'Benzina', 'BENZINA')).not.toBe(d)
  })
})

describe('dopo una rinomina', () => {
  const r = { k: 'categoria', da: 'Benzina', a: 'Carburante' } as const, m = { k: 'metodo', da: 'Carta', a: 'Visa (oro)' } as const
  it('il filtro segue il nome nuovo', () => {
    expect(rinominaNelFiltro({ categoria: 'Benzina', categorie: ['Altro', 'Benzina'], testo: 'x' }, r)).toEqual({ categoria: 'Carburante', categorie: ['Altro', 'Carburante'], testo: 'x' })
    expect(rinominaNelFiltro({ metodo: 'Carta' }, m)).toEqual({ metodo: 'Visa (oro)' })
    const f = { metodo: 'Benzina', categoria: 'Altro' }
    expect(rinominaNelFiltro(f, r)).toBe(f)
  })
  it('la bozza rapida segue il metodo, la nota non cambia', () => {
    expect(rinominaNellaBozza('5 pizza carta ieri', m)).toBe('5 pizza Visa (oro) ieri')
    expect(rinominaNellaBozza('5 visa (oro)', { k: 'metodo', da: 'Visa (oro)', a: '$&' })).toBe('5 $&')
    expect(rinominaNellaBozza('5 cartapesta', m)).toBe('5 cartapesta')
    expect(rinominaNellaBozza('5 benzina', r)).toBe('5 benzina')
  })
  it('"Annulla" o un foglio rimasto aperto salvano con il nome nuovo', () => {
    const d = rinominaVoce(rinominaVoce(D(), 'categoria', 'Benzina', 'Carburante'), 'categoria', 'Carburante', 'Gas')
    const l = [r, { k: 'categoria', da: 'Carburante', a: 'Gas' } as const]
    expect(seguiRinomine(mv({ categoria: 'Benzina' }), d, l).categoria).toBe('Gas')
    expect(seguiRinomine(mv({ categoria: 'Eliminata', metodo: 'Sparito' }), d, l)).toMatchObject({ categoria: 'Altro', metodo: 'Contanti' })
    expect(seguiRinomine(mv({ categoria: 'Fuori elenco' }), { ...d, movimenti: [mv({ categoria: 'Fuori elenco' })] }, l).categoria).toBe('Fuori elenco')
    expect(seguiRinomine(mv({ categoria: 'Regali' }), d, l).categoria).toBe('Regali')
  })
})

describe('backup', () => {
  it('ripara doppioni, "Altro" mancante, metodo vuoto e budget senza categoria', () => {
    const d = fromJson(toJson(D({ movimenti: [mv({ metodo: '', categoria: '' })], impostazioni: { metodi: ['Carta', 'Carta'], categorie: [{ nome: 'A', parole: ['x'] }, { nome: 'A', parole: ['y'] }], budget: { perCategoria: { A: 5, Sparita: 7 } } } })))
    expect(d.impostazioni).toEqual({ metodi: ['Carta'], categorie: [{ nome: 'A', parole: ['x', 'y'] }, { nome: 'Altro', parole: [] }], budget: { perCategoria: { A: 5 } } })
    expect(d.movimenti[0]).toMatchObject({ metodo: 'Carta', categoria: 'Altro' })
  })
  it('CSV: andata e ritorno due volte identico, anche con formule e apostrofi', () => {
    const l = ['=1+1', "'=1+1", "''=x", "l'altro", "'ciao", '-5', '1,5; "x"'].map((nota) => mv({ nota, metodo: '+Carta', categoria: '@casa' }))
    const testo = toCsv(l), r = fromCsv(testo)
    expect(r.map(({ id: _, ...x }) => x)).toEqual(l.map(({ id: _, ...x }) => x))
    expect(toCsv(r)).toBe(testo)
    expect(unisciCsv(D(), r).impostazioni.metodi).toContain('+Carta')
  })
})

describe('parser', () => {
  it('data senza anno: quest’anno fino a tre mesi avanti, poi l’anno scorso', () => {
    const casi: [string, string, string | undefined][] = [
      ['25/12', O, '2026-12-25'], ['31/12', '2027-01-02', '2026-12-31'], ['22/3', O, '2026-03-22'], ['1/4', '2026-01-01', '2026-04-01'], ['2/4', '2026-01-01', '2025-04-02'],
      ['29/2', '2028-01-15', '2028-02-29'], ['29/2', '2028-03-01', '2028-02-29'], ['29/2', '2029-01-10', '2028-02-29'], ['29/2/2024', O, '2024-02-29'],
    ]
    for (const [d, oggi, attesa] of casi) expect(p(`10 treno ${d}`, oggi)?.data, `${d} il ${oggi}`).toBe(attesa)
    expect(p('10 treno 29/2')).toMatchObject({ data: O, nota: 'treno 29/2' }) // né 2026 né 2025: non è una data
  })
  it('1€50 vale 1,50; le migliaia con lo spazio sono rifiutate con un messaggio', () => {
    expect(p('1€50 caffè')).toMatchObject({ importo: 150, nota: 'caffè' })
    expect(p('3 € 20 cose')).toMatchObject({ importo: 300, nota: '20 cose' })
    for (const s of ['1 000 affitto', '+1 500,50 lavoro', '1\u00a0000', '12 345 678']) expect([p(s), importoAmbiguo(s)], s).toEqual([null, true])
    for (const s of ['1000 affitto', '5 20 cose', '5 caffè', 'x', '1,5 200 g pane']) expect(importoAmbiguo(s), s).toBe(false)
  })
  it('tetto di 10 milioni', () => expect([aCentesimiModulo('10.000.000'), aCentesimiModulo('10.000.000,01')]).toEqual([1e9, null]))
})

describe('ricerca per parola', () => {
  const l = [mv({ nota: 'birra', categoria: 'Uscite/bere' }), mv({ nota: 'skipass', categoria: 'Viaggi/sci' }), mv({ nota: 'pieno Perché', categoria: 'Benzina', data: '2026-03-05' }), mv({ categoria: 'Benzina', data: '2025-04-05' })]
  const cerca = (testo: string) => filtra(l, { testo }).map((m) => l.indexOf(m))
  it.each<[string, number[]]>([
    ['sci', [1]], ['benz', [2, 3]], ['BENZINA pieno', [2]], ['pieno benzina', [2]], ['perche', [2]], ['benzina di marzo', [2]], ['benzina 2025', [3]], ['marzo 2026', [2]], ['benzina di maggio', []],
    ['benzina di', [2, 3]], ['viaggi/sci', [1]], ['enzina', []], ['  ', [0, 1, 2, 3]], ['di', []], ['€', []], ['.*(', []],
  ])('"%s"', (testo, attesi) => expect(cerca(testo)).toEqual(attesi))
})

describe('Analisi', () => {
  const per = (tipo: Periodo['tipo'], x: Partial<Periodo> = {}): Periodo => ({ tipo, mese: '2026-12', anno: 2026, da: '2026-12-01', a: '2026-12-10', ...x })
  const nome = (x: Periodo, oggi = O) => nomeConfronto(x, periodoPrecedente(x, oggi)!, oggi)
  it('il nome dice sempre con che cosa si confronta', () => {
    expect(nome(per('mese'))).toBe('novembre fino al 22')
    expect(nome(per('mese-scorso'))).toBe('ottobre')
    expect(nome(per('anno'))).toBe('2025 fino al 22 dicembre')
    expect(nome(per('anno', { anno: 2025 }))).toBe('2024')
    expect(nome(per('settimana'))).toBe('14–15 dic')
    expect(nome(per('mese', { mese: '2026-01' }), '2026-01-05')).toBe('dicembre 2025 fino al 5')
  })
  it('testo del confronto', () => {
    const t = (a: number, b: number) => testoConfronto(variazione(a, b), 'novembre').replace(/\s/g, ' ')
    expect([t(165, 100), t(50, 100), t(100, 100), t(500, 0), t(100001, 100000)]).toEqual(['vs novembre: +65%', 'vs novembre: −50%', 'vs novembre: uguale', 'vs novembre: +5,00 €', 'vs novembre: quasi uguale'])
  })
  it('anno prima incompleto', () => {
    expect(inizioAnno([mv({ data: '2025-10-03' }), mv()], 2025)).toEqual({ parziale: true, primoMese: '2025-10' })
    for (const data of ['2025-01-31', '2024-10-01', '2026-02-01']) expect(inizioAnno([mv({ data })], 2025)).toEqual({ parziale: false, primoMese: null })
    expect(inizioAnno([], 2025).parziale).toBe(false)
  })
  it('stima arrotondata all’euro', () => expect(stimaFineMese([mv({ data: '2026-12-01', importo: 1000 })], '2026-12', O)).toBe(1400))
})

describe('bozze delle note', () => {
  const m = new Map<string, string>()
  beforeEach(() => (m.clear(), vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k), key: (i: number) => [...m.keys()][i], get length() { return m.size } })))
  afterEach(() => (giorniConBozza().forEach((g) => scriviBozza(g, null)), vi.unstubAllGlobals()))
  it('scritta subito in localStorage, tolta con null', () => {
    scriviBozza(O, { testo: 'ciao', base: '' })
    expect(JSON.parse(m.get(`spese:bozzaNota:${O}`)!)).toEqual({ testo: 'ciao', base: '' })
    expect(giorniConBozza()).toEqual([O])
    scriviBozza(O, null)
    expect([m.size, leggiBozza(O)]).toEqual([0, null])
  })
  it('valori rovinati ignorati; con localStorage bloccato resta in memoria', () => {
    m.set(`spese:bozzaNota:${O}`, '{"testo":5}')
    m.set('spese:bozzaNota:boh', 'x')
    expect([leggiBozza(O), giorniConBozza()]).toEqual([null, [O]])
    vi.stubGlobal('localStorage', undefined)
    scriviBozza('2026-01-01', { testo: 'x', base: '' })
    expect(leggiBozza('2026-01-01')?.testo).toBe('x')
  })
})

describe('avvisi fra schede', () => {
  it('BroadcastChannel: arriva alle altre, non a chi scrive', async () => {
    const a: AvvisoSchede[] = [], b: AvvisoSchede[] = []
    const A = apriCanale((x) => a.push(x)), B = apriCanale((x) => b.push(x))
    const avviso = { rinomina: { k: 'metodo', da: 'x', a: 'y' } } as const
    A.invia(avviso)
    await vi.waitFor(() => expect(b).toEqual([avviso]))
    expect(a).toEqual([])
    A.chiudi(), B.chiudi()
  })
  it('senza BroadcastChannel usa l’evento storage', () => {
    let ascolta: ((e: object) => void) | undefined
    const ricevuti: AvvisoSchede[] = []
    vi.stubGlobal('BroadcastChannel', undefined)
    vi.stubGlobal('window', { addEventListener: (_: string, f: typeof ascolta) => (ascolta = f), removeEventListener: () => (ascolta = undefined) })
    vi.stubGlobal('localStorage', { setItem: (key: string, newValue: string) => ascolta?.({ key, newValue }) })
    const c = apriCanale((x) => ricevuti.push(x))
    c.invia({})
    ascolta!({ key: 'altro', newValue: 'x' })
    expect(ricevuti).toEqual([{}])
    c.chiudi()
    expect(ascolta).toBeUndefined()
    vi.unstubAllGlobals()
  })
})
