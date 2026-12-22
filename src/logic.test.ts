import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { filtra, giorniAZero, mediaGiornaliera, perCategoria, totali, topSpese } from './calc'
import { fromCsv, fromJson, toCsv, toJson } from './backup'
import { parseRapido } from './parse'
import { idbStorage, memoryStorage, type Storage } from './storage'
import { uid } from './id'
import { aCentesimi } from './money'
import { IMPOSTAZIONI_DEFAULT, type Dati, type Movimento } from './types'

const mv = (o: Partial<Movimento>): Movimento => ({ id: Math.random().toString(), data: '2026-01-01', importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })

describe('totali', () => {
  it('giorno vuoto', () => expect(totali([])).toMatchObject({ entrate: 0, uscite: 0, saldo: 0 }))
  it('entrate/uscite per metodo e saldo', () => {
    const t = totali([mv({ importo: 1000, tipo: 'entrata', metodo: 'Carta' }), mv({ importo: 250 }), mv({ importo: 50, metodo: 'Carta' })])
    expect(t.entrate).toBe(1000)
    expect(t.uscite).toBe(300)
    expect(t.saldo).toBe(700)
    expect(t.perMetodo.Carta).toEqual({ entrate: 1000, uscite: 50 })
    expect(t.perMetodo.Contanti).toEqual({ entrate: 0, uscite: 250 })
  })
  it('investimento e da_dare esclusi dal saldo', () => {
    const t = totali([mv({ importo: 6100, tipo: 'investimento' }), mv({ importo: 400, tipo: 'da_dare' })])
    expect(t).toMatchObject({ uscite: 0, saldo: 0, investimenti: 6100, daDare: 400 })
  })
})

describe('analisi', () => {
  const movs = [mv({ data: '2026-01-02', importo: 500, categoria: 'A' }), mv({ data: '2026-01-02', importo: 300, categoria: 'B' }), mv({ data: '2026-01-04', importo: 200, categoria: 'A' }), mv({ data: '2026-01-05', importo: 9000, tipo: 'investimento' })]
  it('per categoria solo uscite, ordinate', () => expect(perCategoria(movs)).toEqual([{ categoria: 'A', totale: 700 }, { categoria: 'B', totale: 300 }]))
  it('top spese', () => expect(topSpese(movs, 1)[0].importo).toBe(500))
  it('media e giorni a zero', () => {
    expect(mediaGiornaliera(movs, '2026-01-01', '2026-01-05')).toBe(200)
    expect(giorniAZero(movs, '2026-01-01', '2026-01-05')).toBe(3)
  })
})

describe('filtra', () => {
  const movs = [mv({ data: '2026-01-10', nota: 'Caffè bar', categoria: 'Caffè/cibo fuori' }), mv({ data: '2026-02-10', metodo: 'Carta', tipo: 'entrata' }), mv({ data: '2026-02-20', nota: 'benzina', categoria: 'Benzina', metodo: 'Carta' })]
  it('periodo', () => expect(filtra(movs, { da: '2026-02-01', a: '2026-02-28' })).toHaveLength(2))
  it('combinati', () => expect(filtra(movs, { metodo: 'Carta', tipo: 'uscita' })).toHaveLength(1))
  it('testo senza accenti/maiuscole', () => expect(filtra(movs, { testo: 'CAFFE' })).toHaveLength(1))
  it('testo cerca anche nella categoria', () => expect(filtra(movs, { testo: 'benz' })).toHaveLength(1))
  it('nessun filtro', () => expect(filtra(movs, {})).toHaveLength(3))
})

describe('parseRapido', () => {
  const p = (s: string) => parseRapido(s, IMPOSTAZIONI_DEFAULT, '2026-12-22')
  it('semplice', () => expect(p('1.5 caffè')).toEqual({ data: '2026-12-22', importo: 150, tipo: 'uscita', metodo: 'Contanti', categoria: 'Caffè/cibo fuori', nota: 'caffè' }))
  it('virgola e metodo', () => expect(p('30,5 benzina carta')).toMatchObject({ importo: 3050, metodo: 'Carta', categoria: 'Benzina', nota: 'benzina' }))
  it('entrata con +', () => expect(p('+100 lavoro')).toMatchObject({ tipo: 'entrata', importo: 10000, categoria: 'Lavoro' }))
  it('ieri', () => expect(p('ieri 12 pizza')).toMatchObject({ data: '2026-12-21', importo: 1200 }))
  it('data gg/mm', () => expect(p('5 caffe 03/12')?.data).toBe('2026-12-03'))
  it('data impossibile non è una data', () => expect(p('5 caffe 31/02')?.data).toBe('2026-12-22'))
  it('categoria sconosciuta -> Altro', () => expect(p('7 qualcosa')?.categoria).toBe('Altro'))
  it('tipo investimento', () => expect(p('61 btc investimento')).toMatchObject({ tipo: 'investimento', importo: 6100 }))
  it('senza importo / importo zero', () => {
    expect(p('caffè')).toBeNull()
    expect(p('0 caffè')).toBeNull()
  })
  it('importo in qualunque posizione', () => expect(p('caffè 1,2')?.importo).toBe(120))
})

const dati: Dati = {
  movimenti: [mv({ id: 'a', importo: 1234, nota: 'con, virgola "e" apici' }), mv({ id: 'b', tipo: 'entrata', data: '2026-03-03' })],
  note: { '2026-01-01': 'capodanno' },
  impostazioni: IMPOSTAZIONI_DEFAULT,
}

describe.each([['memoria', () => memoryStorage()], ['indexeddb', () => idbStorage('t' + Math.random())]] as [string, () => Storage][])('storage %s', (_, mk) => {
  it('put/delete/note/impostazioni', async () => {
    const s = mk()
    expect((await s.load()).impostazioni).toEqual(IMPOSTAZIONI_DEFAULT)
    await s.putMovimento(dati.movimenti[0])
    await s.putMovimento({ ...dati.movimenti[0], importo: 99 })
    await s.putMovimento(dati.movimenti[1])
    await s.deleteMovimento('b')
    await s.putNota('2026-01-01', 'x')
    await s.putNota('2026-01-02', 'y')
    await s.putNota('2026-01-02', '')
    await s.putImpostazioni({ metodi: ['Contanti'], categorie: [] })
    const d = await s.load()
    expect(d.movimenti).toHaveLength(1)
    expect(d.movimenti[0].importo).toBe(99)
    expect(d.note).toEqual({ '2026-01-01': 'x' })
    expect(d.impostazioni.metodi).toEqual(['Contanti'])
  })
  it('export -> cancella tutto -> import ripristina identico', async () => {
    const s = mk()
    await s.replaceAll(dati)
    const json = toJson(await s.load())
    await s.replaceAll({ movimenti: [], note: {}, impostazioni: IMPOSTAZIONI_DEFAULT })
    expect((await s.load()).movimenti).toHaveLength(0)
    await s.replaceAll(fromJson(json))
    const d = await s.load()
    expect(d.movimenti.sort((a, b) => a.id.localeCompare(b.id))).toEqual(dati.movimenti)
    expect(d.note).toEqual(dati.note)
  })
})

describe('backup', () => {
  it('csv round trip (campi con virgole e apici)', () => {
    const r = fromCsv(toCsv(dati.movimenti))
    expect(r.map(({ id, ...x }) => x)).toEqual([...dati.movimenti].sort((a, b) => a.data.localeCompare(b.data)).map(({ id, ...x }) => x))
  })
  it('csv non valido rifiutato', () => {
    expect(() => fromCsv('a,b')).toThrow()
    expect(() => fromCsv('data,importo,tipo,metodo,categoria,nota\n2026-01-01,abc,uscita,Contanti,Altro,')).toThrow()
  })
  it('json non valido rifiutato', () => {
    expect(() => fromJson('{"movimenti":1}')).toThrow()
    expect(() => fromJson(JSON.stringify({ movimenti: [{ id: 'x', data: 'ieri', importo: 1, tipo: 'uscita' }], note: {}, impostazioni: IMPOSTAZIONI_DEFAULT }))).toThrow()
  })
})

describe('regressioni dalla revisione', () => {
  const base = { movimenti: [], note: {}, impostazioni: IMPOSTAZIONI_DEFAULT }
  const json = (o: object) => JSON.stringify({ ...base, ...o })
  it('fromJson rifiuta strutture rotte', () => {
    expect(() => fromJson(json({ note: null }))).toThrow()
    expect(() => fromJson(json({ impostazioni: { metodi: 'x', categorie: {} } }))).toThrow()
    expect(() => fromJson(json({ impostazioni: { metodi: ['A'], categorie: [{ nome: 'X' }] } }))).toThrow() // senza parole
    expect(() => fromJson(json({ movimenti: [{ id: 'a', data: '2026-13-45', importo: 1, tipo: 'uscita', metodo: 'A', categoria: 'B' }] }))).toThrow()
    expect(() => fromJson(json({ movimenti: [{ id: 'a', data: '2026-02-31', importo: 1, tipo: 'uscita', metodo: 'A', categoria: 'B' }] }))).toThrow()
    expect(() => fromJson(json({ movimenti: [{ id: 'a', data: '2026-01-01', importo: 1, tipo: 'uscita', metodo: 'A' }] }))).toThrow() // senza categoria
    expect(() => fromJson(json({ note: { ieri: 'x' } }))).toThrow()
  })
  it('replaceAll con dati rotti non cancella quelli esistenti (IndexedDB)', async () => {
    const s = idbStorage('r' + Math.random())
    await s.replaceAll(dati)
    await expect(s.replaceAll({ ...dati, note: null as never })).rejects.toThrow()
    const d = await s.load()
    expect(d.movimenti).toHaveLength(2)
    expect(d.note).toEqual(dati.note)
  })
  it('parser: data ISO impossibile non è una data', () => expect(parseRapido('10 pizza 2026-02-31', IMPOSTAZIONI_DEFAULT, '2026-12-22')?.data).toBe('2026-12-22'))
  it('parser: il nome della categoria conta come parola chiave', () => {
    const imp = { ...IMPOSTAZIONI_DEFAULT, categorie: [...IMPOSTAZIONI_DEFAULT.categorie, { nome: 'Palestra', parole: [] }] }
    expect(parseRapido('10 palestra', imp, '2026-12-22')?.categoria).toBe('Palestra')
  })
  it('parser: metodo con più parole, solo in coda', () => {
    const imp = { ...IMPOSTAZIONI_DEFAULT, metodi: ['Contanti', 'Carta di credito'] }
    expect(parseRapido('20 cena carta di credito', imp, '2026-12-22')).toMatchObject({ metodo: 'Carta di credito', nota: 'cena' })
    expect(parseRapido('10 carta regalo', IMPOSTAZIONI_DEFAULT, '2026-12-22')).toMatchObject({ metodo: 'Contanti', nota: 'carta regalo', categoria: 'Regali' })
  })
  it('parser: "ieri" è relativo a oggi vero, il default è il giorno guardato', () => {
    expect(parseRapido('5 caffè ieri', IMPOSTAZIONI_DEFAULT, '2026-12-22', '2026-03-05')?.data).toBe('2026-12-21')
    expect(parseRapido('5 caffè', IMPOSTAZIONI_DEFAULT, '2026-12-22', '2026-03-05')?.data).toBe('2026-03-05')
  })
  it('totali: un metodo con soli investimenti non compare', () => expect(totali([mv({ tipo: 'investimento', metodo: 'Broker' })]).perMetodo).toEqual({}))
  it('csv: BOM e categoria vuota', () => {
    const r = fromCsv('\uFEFFdata,importo,tipo,metodo,categoria,nota\n2026-01-01,2.50,uscita,Contanti,,x')
    expect(r[0]).toMatchObject({ importo: 250, categoria: 'Altro' })
    expect(() => fromCsv('data,importo,tipo,metodo,categoria,nota\n2026-02-31,1,uscita,Contanti,Altro,')).toThrow()
  })
})

describe('regressioni dai test avversari', () => {
  const p = (s: string, oggi = '2026-12-22') => parseRapido(s, IMPOSTAZIONI_DEFAULT, oggi)
  it('"+ 100 lavoro" è un\'entrata', () => expect(p('+ 100 lavoro')).toMatchObject({ tipo: 'entrata', importo: 10000 }))
  it('migliaia e importi ambigui', () => {
    expect(p('1.000 affitto')?.importo).toBe(100000)
    expect(p('1.234,56 affitto')?.importo).toBe(123456)
    expect(p('12,345 pizza')).toBeNull()
    expect(p('1.000 2 cose')?.importo).toBe(100000)
  })
  it('simbolo €', () => {
    expect(p('1,50 € caffè')).toMatchObject({ importo: 150, nota: 'caffè' })
    expect(p('€1,50 caffè')?.importo).toBe(150)
    expect(p('caffè 1,50€')).toMatchObject({ importo: 150, nota: 'caffè' })
  })
  it('importi enormi rifiutati', () => {
    expect(aCentesimi('99999999999999999999')).toBeNull()
    expect(aCentesimi('9'.repeat(400))).toBeNull()
  })
  it('"da dare", l\'altroieri, anno', () => {
    expect(p('5 da dare a Luca')).toMatchObject({ tipo: 'da_dare', nota: 'a Luca' })
    expect(p("5 caffè l'altroieri")?.data).toBe('2026-12-20')
    expect(p('5 caffè 31/12', '2027-01-02')?.data).toBe('2026-12-31')
    expect(p('5 caffè 1/1/0050')?.data).toBe('2026-12-22') // anno assurdo: non è una data
  })
  it('metodo fatto di soli simboli ignorato', () => {
    const imp = { ...IMPOSTAZIONI_DEFAULT, metodi: ['Contanti', '💳'] }
    expect(parseRapido('1,50 € caffè', imp, '2026-12-22')?.metodo).toBe('Contanti')
  })
  it('csv: virgolette a metà testo, virgole non protette, punto e virgola, virgolette aperte', () => {
    const h = 'data,importo,tipo,metodo,categoria,nota'
    const r = fromCsv(`${h}\n2026-01-01,5,uscita,Contanti,Altro,TV 32" LG\n2026-01-02,6,uscita,Contanti,Altro,ok`)
    expect(r.map((x) => x.nota)).toEqual(['TV 32" LG', 'ok'])
    expect(() => fromCsv(`${h}\n2026-01-01,5,uscita,Contanti,Altro,pane, latte`)).toThrow(/6 colonne/)
    expect(() => fromCsv(`${h}\n2026-01-01,5,uscita,Contanti,Altro,"aperta`)).toThrow(/Virgolette/)
    expect(fromCsv('data;importo;tipo;metodo;categoria;nota\n2026-01-01;5;uscita;Contanti;Altro;x')).toHaveLength(1)
  })
  it('json: serve almeno un metodo e una categoria', () => {
    expect(() => fromJson(JSON.stringify({ movimenti: [], note: {}, impostazioni: { metodi: [], categorie: [] } }))).toThrow()
  })
  it("l'ordine dei movimenti resta quello d'inserimento dopo il ricaricamento", async () => {
    const s = idbStorage('o' + Math.random())
    const ids = Array.from({ length: 30 }, () => uid())
    expect([...ids].sort()).toEqual(ids)
    for (const id of ids) await s.putMovimento(mv({ id }))
    expect((await s.load()).movimenti.map((m) => m.id)).toEqual(ids)
  })
})
