import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fromCsv, fromJson, toCsv, toJson, unisciCsv } from './backup'
import { conBudget, rinominaVoce, senzaCategoria, statoBudget } from './budget'
import { totali } from './calc'
import { categoriaImparata, frequenti } from './frequenti'
import { aCentesimi, aCentesimiModulo } from './money'
import { parseRapido } from './parse'
import { segnaBackupFatto, serveBackup, ultimoBackup } from './promemoria'
import { idbStorage } from './storage'
import { IMPOSTAZIONI_DEFAULT, type Dati, type Impostazioni, type Movimento } from './types'

let n = 0
const mv = (o: Partial<Movimento> = {}): Movimento => ({ id: `m${n++}`, data: '2026-12-10', importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const O = '2026-12-22'
const imp = (budget?: Impostazioni['budget']): Impostazioni => ({ ...IMPOSTAZIONI_DEFAULT, ...(budget && { budget }) })
const V2: Dati = {
  movimenti: [mv({ id: 'a', tipo: 'da_dare', chiuso: true, nota: 'Luca' }), mv({ id: 'b', tipo: 'da_dare', chiuso: false }), mv({ id: 'c' })],
  note: { '2026-12-10': 'nota finta' },
  impostazioni: imp({ totale: 50000, perCategoria: { Benzina: 6000, Shopping: 4000 } }),
}

describe('backup JSON', () => {
  it('andata e ritorno identico con chiuso e budget, anche passando da IndexedDB', async () => {
    const s = idbStorage('v2')
    await s.replaceAll(fromJson(toJson(V2)))
    const letto = await s.load()
    expect(letto).toEqual(V2)
    expect(letto.movimenti[2]).not.toHaveProperty('chiuso')
  })
  it('un backup v1 si legge senza perdite e senza campi inventati', () => {
    const v1 = { movimenti: [mv()], note: { '2026-01-01': 'x' }, impostazioni: IMPOSTAZIONI_DEFAULT }
    const r = fromJson(JSON.stringify({ versione: 1, ...v1 }))
    expect(r).toEqual(v1)
    expect(r.impostazioni).not.toHaveProperty('budget')
  })
  it('campi sconosciuti o rovinati vengono tolti, i movimenti restano', () => {
    const r = fromJson(JSON.stringify({
      ...V2,
      movimenti: [{ ...mv({ id: 'x' }), chiuso: 'sì', altro: 1 }],
      impostazioni: { ...imp(), strano: true, budget: { totale: -5, strano: 1, perCategoria: { Benzina: 6000, Regali: 1.5, Altro: '10', Shopping: -1, Lavoro: null, '': 5 } } },
    }))
    expect(Object.keys(r.movimenti[0]).sort()).toEqual(['categoria', 'data', 'id', 'importo', 'metodo', 'nota', 'tipo'])
    expect(r.impostazioni).toEqual(imp({ perCategoria: { Benzina: 6000 } }))
    for (const budget of [null, 5, 'x', [], {}, { perCategoria: [1] }]) expect(fromJson(JSON.stringify({ ...V2, impostazioni: { ...imp(), budget } })).impostazioni).toEqual(imp())
  })
})

it('un archivio IndexedDB creato dalla v1 si apre senza perdite', async () => {
  const v1 = [{ id: '1', data: '2026-01-02', importo: 150, tipo: 'uscita', metodo: 'Carta', categoria: 'Benzina', nota: 'x' }]
  const vecchie = { metodi: ['Contanti', 'Carta'], categorie: [{ nome: 'Benzina', parole: ['benza'] }] }
  await new Promise<void>((ok, ko) => {
    const r = indexedDB.open('v1', 1)
    r.onerror = () => ko(r.error)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('movimenti', { keyPath: 'id' }).put(v1[0])
      r.result.createObjectStore('note').put('diario', '2026-01-02')
      r.result.createObjectStore('meta').put(vecchie, 'impostazioni')
    }
    r.onsuccess = () => (r.result.close(), ok())
  })
  const d = await idbStorage('v1').load()
  expect(d).toEqual({ movimenti: v1, note: { '2026-01-02': 'diario' }, impostazioni: vecchie })
  expect(statoBudget(d.movimenti, d.impostazioni, '2026-01', O)).toEqual({ categorie: [] })
})

describe('CSV', () => {
  it("l'import non cancella budget, diario e movimenti; riusa i nomi e crea quelli mancanti", () => {
    const r = unisciCsv(V2, fromCsv('data,importo,tipo,metodo,categoria,nota\n2026-01-01,2.50,uscita,CARTA,benzina,x\n2026-01-01,3,uscita,Buoni,Palestra,\n2026-01-02,3,uscita,buoni,palestra,'))
    expect(r.impostazioni.budget).toEqual(V2.impostazioni.budget)
    expect(r.note).toEqual(V2.note)
    expect(r.movimenti.slice(0, 3)).toEqual(V2.movimenti)
    expect(r.movimenti.slice(3).map((m) => [m.metodo, m.categoria])).toEqual([['Carta', 'Benzina'], ['Buoni', 'Palestra'], ['Buoni', 'Palestra']])
    expect(r.impostazioni.metodi).toEqual(['Contanti', 'Carta', 'Buoni'])
    expect(r.impostazioni.categorie.at(-1)).toEqual({ nome: 'Palestra', parole: [] })
    expect(IMPOSTAZIONI_DEFAULT.metodi).toHaveLength(2) // l'originale non cambia
  })
  it('formato per Excel italiano: BOM, punto e virgola, virgola decimale; non porta chiuso', () => expect(toCsv([V2.movimenti[0]])).toBe('\uFEFFdata;importo;tipo;metodo;categoria;nota;lavoro;ore;paga;dal;al\n2026-12-10;1,00;da_dare;Contanti;Altro;Luca;;;;;'))
  it('nel CSV il punto resta decimale', () => {
    expect(aCentesimi('1.000')).toBeNull()
    expect(aCentesimi('1.234,56')).toBeNull()
    expect(aCentesimi('12.5')).toBe(1250)
  })
})

describe('budget: modifica', () => {
  it('rinominare una categoria sposta il budget e i movimenti', () => {
    const r = rinominaVoce({ ...V2, movimenti: [mv({ categoria: 'Benzina', chiuso: true }), mv()] }, 'categoria', 'Benzina', 'Carburante')
    expect(r.impostazioni.budget).toEqual({ totale: 50000, perCategoria: { Carburante: 6000, Shopping: 4000 } })
    expect(r.impostazioni.categorie.find((c) => c.nome === 'Carburante')?.parole).toContain('benzina')
    expect(r.movimenti.map((m) => [m.categoria, m.chiuso])).toEqual([['Carburante', true], ['Altro', undefined]])
  })
  it('rinominare un metodo non tocca il budget; senza budget non lo inventa', () => {
    const r = rinominaVoce({ ...V2, movimenti: [mv()] }, 'metodo', 'Contanti', 'Cash')
    expect(r.impostazioni).toEqual({ ...V2.impostazioni, metodi: ['Cash', 'Carta'] })
    expect(r.movimenti[0].metodo).toBe('Cash')
    expect(rinominaVoce({ ...V2, impostazioni: imp() }, 'categoria', 'Benzina', 'B').impostazioni).not.toHaveProperty('budget')
  })
  it('eliminare una categoria toglie solo il suo budget', () => {
    const r = senzaCategoria(V2.impostazioni, 'Benzina')
    expect(r.categorie.some((c) => c.nome === 'Benzina')).toBe(false)
    expect(r.budget).toEqual({ totale: 50000, perCategoria: { Shopping: 4000 } })
  })
  it('imposta e toglie i limiti; senza limiti il campo sparisce', () => {
    const a = conBudget(conBudget(imp(), 1000), 500, 'Regali')
    expect(a.budget).toEqual({ totale: 1000, perCategoria: { Regali: 500 } })
    expect(conBudget(a, null).budget).toEqual({ perCategoria: { Regali: 500 } })
    expect(conBudget(conBudget(a, null), null, 'Regali')).toEqual(imp())
  })
})

describe('statoBudget', () => {
  const tot = (speso: number, mese = '2026-12', oggi = O) => statoBudget([mv({ importo: speso, data: `${mese}-05` })], imp({ totale: 10000 }), mese, oggi).totale
  it('soglie 79, 80, 100, 101%', () => {
    expect([7999, 8000, 10000, 10001, 10100].map((s) => [tot(s)!.perc, tot(s)!.stato])).toEqual([[79, 'ok'], [80, 'attenzione'], [100, 'attenzione'], [100, 'superato'], [101, 'superato']])
  })
  it('quota al giorno: oggi incluso, ultimo giorno, superato, mese passato e futuro', () => {
    expect(tot(5000)!.quotaGiorno).toBe(500) // 22..31 dicembre = 10 giorni
    expect(tot(5000, '2026-12', '2026-12-31')!.quotaGiorno).toBe(5000)
    expect(tot(12000)!.quotaGiorno).toBe(0)
    expect(tot(7200, '2026-02')!.quotaGiorno).toBe(100) // 28 giorni
    expect(tot(6900, '2027-01')!.quotaGiorno).toBe(100) // 31 giorni
  })
  it('solo uscite del mese; categorie nell’ordine delle impostazioni', () => {
    const movs = [mv({ importo: 900, categoria: 'Benzina' }), mv({ importo: 5000, categoria: 'Benzina', tipo: 'entrata' }), mv({ importo: 5000, categoria: 'Benzina', tipo: 'da_dare' }), mv({ importo: 5000, tipo: 'investimento' }), mv({ importo: 5000, categoria: 'Benzina', data: '2026-11-30' }), mv({ importo: 50 })]
    const s = statoBudget(movs, imp({ totale: 2000, perCategoria: { Shopping: 100, Benzina: 1000, Sparita: 5 } }), '2026-12', O)
    expect(s.totale).toMatchObject({ limite: 2000, speso: 950 })
    expect(s.categorie).toEqual([{ categoria: 'Benzina', limite: 1000, speso: 900, perc: 90, stato: 'attenzione' }, { categoria: 'Shopping', limite: 100, speso: 0, perc: 0, stato: 'ok' }])
  })
  it('limite zero = nessun budget', () => expect(statoBudget([], imp({ totale: 0, perCategoria: { Benzina: 0 } }), '2026-12', O)).toEqual({ categorie: [] }))
})

it('"da dare" saldati fuori dal totale', () => expect(totali([mv({ tipo: 'da_dare', importo: 400 }), mv({ tipo: 'da_dare', importo: 900, chiuso: true }), mv({ tipo: 'da_dare', importo: 50, chiuso: false })]).daDare).toBe(450))

it('aCentesimiModulo', () => {
  const casi: [string, number | null][] = [['1.234,56', 123456], ['1.234', 123400], ['1.234.567,8', 123456780], ['12,5', 1250], ['12.50', 1250], [' 7 ', 700], ['1234,56', 123456]]
  for (const [s, c] of casi) expect(aCentesimiModulo(s), s).toBe(c)
  for (const s of ['', '0', '0,00', '0.500', '1,234.56', '1.23.4', '12.3456', '12,345', '1234.567', '-5', '1e3', 'abc', '1 000']) expect(aCentesimiModulo(s), s).toBeNull()
})

describe('parser v2', () => {
  const p = (s: string, storico?: Movimento[], i = IMPOSTAZIONI_DEFAULT) => parseRapido(s, i, O, O, storico)
  it('Lavoro senza segno = entrata, salvo segno o tipo esplicito', () => {
    expect(p('100 stipendio')).toMatchObject({ tipo: 'entrata', importo: 10000, categoria: 'Lavoro' })
    expect(p('+100 stipendio')?.tipo).toBe('entrata')
    for (const s of ['-20 lavoro', '- 20 lavoro', '−20 lavoro']) expect(p(s), s).toMatchObject({ tipo: 'uscita', importo: 2000, categoria: 'Lavoro', nota: 'lavoro' })
    expect(p('20 lavoro da dare')?.tipo).toBe('da_dare')
    expect(p('20 lavoro investimento')?.tipo).toBe('investimento')
    expect(p('12 pranzo lavoro')).toMatchObject({ tipo: 'uscita', categoria: 'Caffè/cibo fuori' })
  })
  it('la categoria imparata vince sulle parole chiave, solo a nota identica e stesso tipo', () => {
    const st = [mv({ nota: 'Pizza', categoria: 'Uscite/bere' }), mv({ nota: 'tabacchi', categoria: 'Shopping' })]
    expect(p('9 PIZZA', st)?.categoria).toBe('Uscite/bere')
    expect(p('9 pizza')?.categoria).toBe('Caffè/cibo fuori')
    expect(p('9 pizza napoli', st)?.categoria).toBe('Caffè/cibo fuori')
    expect(p('9 Tabacchi carta ieri', st)).toMatchObject({ categoria: 'Shopping', metodo: 'Carta', data: '2026-12-21' })
    expect(p('+9 tabacchi', st)?.categoria).toBe('Altro')
  })
  it('"Altro" nello storico non blocca una parola chiave aggiunta dopo', () => expect(p('9 pizza', [mv({ nota: 'pizza' })])?.categoria).toBe('Caffè/cibo fuori'))
  it('imparata Lavoro = entrata; una uscita già corretta resta uscita', () => {
    expect(p('50 stipendio', [mv({ nota: 'stipendio', categoria: 'Regali' })])).toMatchObject({ tipo: 'uscita', categoria: 'Regali' })
    expect(p('50 stipendio', [mv({ nota: 'stipendio', tipo: 'entrata', categoria: 'Lavoro' })])).toMatchObject({ tipo: 'entrata', categoria: 'Lavoro' })
  })
  it('una categoria che non esiste più non viene proposta', () => expect(p('9 tabacchi', [mv({ nota: 'tabacchi', categoria: 'Vecchia' })])?.categoria).toBe('Altro'))
  it('importi ambigui ancora rifiutati', () => expect([p('0.500 pane'), p('12,345 pizza')]).toEqual([null, null]))
})

describe('frequenti e categoria imparata', () => {
  const tre = (o: Partial<Movimento>) => [mv(o), mv(o), mv(o)]
  it('esclude note vuote, altri tipi, fuori periodo, futuro e categorie sparite', () => {
    const l = [...tre({ nota: ' ' }), ...tre({ nota: 'paga', tipo: 'entrata' }), ...tre({ nota: 'vecchia', data: '2026-10-23' }), ...tre({ nota: 'futura', data: '2026-12-23' }), ...tre({ nota: 'x', categoria: 'Sparita' }), ...tre({ nota: 'limite', data: '2026-10-24' })]
    expect(frequenti(l, O, 6, ['Altro']).map((f) => f.nota)).toEqual(['limite'])
  })
  it('accenti e maiuscole insieme, metodi separati, ordine per usi e massimo n', () => {
    const l = [...tre({ nota: 'Caffè' }), mv({ nota: ' caffe ' }), ...tre({ nota: 'caffè', metodo: 'Carta' }), mv({ nota: 'pane' }), mv({ nota: 'pane' })]
    expect(frequenti(l, O).map((f) => f.metodo)).toEqual(['Contanti', 'Carta'])
    expect(frequenti(l, O, 1)).toHaveLength(1)
  })
  it('dopo una rinomina propone il nome nuovo', () => {
    const d = rinominaVoce({ ...V2, movimenti: tre({ nota: 'pieno', categoria: 'Benzina' }) }, 'categoria', 'Benzina', 'Carburante')
    const nomi = d.impostazioni.categorie.map((c) => c.nome)
    expect(frequenti(d.movimenti, O, 6, nomi)[0].categoria).toBe('Carburante')
    expect(categoriaImparata(d.movimenti, 'Pieno', 'uscita', nomi)).toBe('Carburante')
  })
  it('nota vuota non insegna nulla; a parità vince la più recente', () => {
    expect(categoriaImparata([mv({ nota: '' })], '  ', 'uscita', ['Altro'])).toBeNull()
    expect(categoriaImparata([mv({ nota: 'x', data: '2026-12-02', categoria: 'Regali' }), mv({ nota: 'x', data: '2026-12-01' })], 'x', 'uscita', ['Altro', 'Regali'])).toBe('Regali')
  })
})

describe('promemoria backup', () => {
  const m = new Map<string, string>()
  beforeEach(() => (m.clear(), vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) })))
  afterEach(() => vi.unstubAllGlobals())
  const dati = (q: number): Dati => ({ ...V2, movimenti: Array.from({ length: q }, () => mv()) })
  it('serve da 20 movimenti, se manca o ha più di 30 giorni', () => {
    expect([serveBackup(dati(19), O), serveBackup(dati(20), O)]).toEqual([false, true])
    segnaBackupFatto('2026-11-22')
    expect([...m]).toEqual([['spese:ultimoBackup', '2026-11-22']])
    expect(serveBackup(dati(20), O)).toBe(false) // 30 giorni
    expect(serveBackup(dati(20), '2026-12-23')).toBe(true) // 31
  })
  it('valore rovinato o localStorage bloccato: nessun errore', () => {
    m.set('spese:ultimoBackup', 'boh')
    expect(ultimoBackup()).toBeNull()
    const no = () => { throw new Error('bloccato') }
    vi.stubGlobal('localStorage', { getItem: no, setItem: no })
    expect(() => segnaBackupFatto(O)).not.toThrow()
    expect(serveBackup(dati(20), O)).toBe(true)
  })
})
