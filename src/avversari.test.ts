// Test avversari del collaudo V2 (docs/ondata3-V2-codice-dati.md), adattati alle correzioni
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { fromCsv, fromJson, toCsv, toJson, unisciCsv } from './backup'
import { conBudget, eliminaVoce, rinominaVoce, senzaCategoria, statoBudget } from './budget'
import { filtra, totali, giorniAZero } from './calc'
import * as A from './analisi'
import { spostaMese } from './screens/Calendario'
import { variazione as varCal, celleMese, livello } from './components/Heatmap'
import { addGiorni, dataValida, giorniTra } from './date'
import { aCentesimi, aCentesimiModulo } from './money'
import { daFoglio, importoTesto, validaFoglio } from './oggi'
import { parseRapido } from './parse'
import { frequenti } from './frequenti'
import { evidenzia, cercaDiario, primiGiorni } from './screens/Movimenti'
import { idbStorage } from './storage'
import { euro } from './format'
import { IMPOSTAZIONI_DEFAULT as DEF, type Dati, type Movimento } from './types'

let n = 0
const mv = (o: Partial<Movimento> = {}): Movimento => ({ id: `m${String(n++).padStart(6, '0')}`, data: '2026-12-10', importo: 100, tipo: 'uscita', metodo: 'Contanti', categoria: 'Altro', nota: '', ...o })
const O = '2026-12-22'
const D = (o: Partial<Dati> = {}): Dati => ({ movimenti: [], note: {}, impostazioni: structuredClone(DEF), ...o })
const p = (s: string, st: Movimento[] = [], oggi = O, imp = DEF) => parseRapido(s, imp, oggi, oggi, st)
const H = 'data,importo,tipo,metodo,categoria,nota\n'

describe('1 json/csv', () => {
  it('round trip con budget ostile (__proto__, constructor)', async () => {
    const raw = JSON.stringify(D()).replace('"categorie":[', '"budget":{"totale":5,"perCategoria":{"__proto__":7,"constructor":8}},"categorie":[{"nome":"__proto__","parole":[]},{"nome":"constructor","parole":["x"]},')
    const d = fromJson(raw)
    const s = idbStorage('ostile'); await s.replaceAll(d); const l = await s.load()
    expect(Object.entries(l.impostazioni.budget!.perCategoria!)).toEqual([['__proto__', 7], ['constructor', 8]])
    expect(statoBudget([mv({ categoria: 'constructor' })], l.impostazioni, '2026-12', O).categorie.map((c) => [c.categoria, c.speso])).toEqual([['__proto__', 0], ['constructor', 100]])
    expect(fromJson(toJson(l))).toEqual(d)
  })
  it.each([
    ['null', 'null'], ['[]', '[]'], ['5', '5'], ['vuoto', ''], ['mov null', JSON.stringify({ ...D(), movimenti: [null] })],
    ['note mancanti', JSON.stringify({ ...D(), note: undefined })], ['importo stringa', JSON.stringify(D({ movimenti: [mv({ importo: '5' as never })] }))],
    ['importo 0', JSON.stringify(D({ movimenti: [mv({ importo: 0 })] }))], ['data 31/2', JSON.stringify(D({ movimenti: [mv({ data: '2026-02-31' })] }))],
    ['id doppi', JSON.stringify(D({ movimenti: [mv({ id: 'a' }), mv({ id: 'a' })] }))], ['tipo', JSON.stringify(D({ movimenti: [mv({ tipo: 'x' as never })] }))],
  ])('rifiutato: %s', (_n, s) => expect(() => fromJson(s)).toThrow())
  it('importo oltre gli interi sicuri rifiutato', () => expect(() => fromJson(toJson(D({ movimenti: [mv({ importo: 1e300 })] })))).toThrow())
  it('metodi/categorie doppi non passano', () => {
    let d: Dati | undefined
    try { d = fromJson(toJson(D({ impostazioni: { metodi: ['Carta', 'Carta'], categorie: [{ nome: 'A', parole: [] }, { nome: 'A', parole: [] }] } }))) } catch { return }
    expect(new Set(d.impostazioni.metodi).size).toBe(d.impostazioni.metodi.length)
  })
  it('senza "Altro": la categoria proposta esiste', () => {
    const d = fromJson(toJson(D({ impostazioni: { metodi: ['Carta'], categorie: [{ nome: 'Cibo', parole: [] }] } })))
    expect(d.impostazioni.categorie.map((c) => c.nome)).toContain(p('5 boh', [], O, d.impostazioni)!.categoria)
  })
  it('CSV: andata e ritorno di testi difficili', () => {
    const l = ['a,b', 'x;y', '"q"', 'TV 32"', 'riga1\nriga2', 'r\r\nn', ' spazi ', '=1+1', '-5', '@x', '+39 333', '\t=1', '\u202Eabc', '🍕', '\uFEFFx', "'x"].map((nota) => mv({ nota }))
    expect(fromCsv(toCsv(l)).map((m) => m.nota)).toEqual(l.map((m) => m.nota))
  })
  it('CSV: importi casuali esatti, anche nel foglio', () => {
    for (let i = 0; i < 20000; i++) {
      const c = 1 + Math.floor(Math.random() * 10 ** (1 + Math.floor(Math.random() * 14)))
      if (aCentesimi((c / 100).toFixed(2)) !== c || (c <= 1e9 && aCentesimiModulo(importoTesto(c)) !== c)) throw new Error(String(c))
    }
  })
  it('CSV: importo al massimo intero sicuro', () => { const m = mv({ importo: Number.MAX_SAFE_INTEGER }); expect(fromCsv(toCsv([m]))[0].importo).toBe(m.importo) })
  it('CSV: metodo vuoto (ammesso dal JSON) si reimporta', () => { const d = fromJson(toJson(D({ movimenti: [mv({ metodo: '' })] }))); expect(fromCsv(toCsv(d.movimenti))).toHaveLength(1) })
  it('CSV: categoria di soli spazi non crea una categoria vuota', () => expect(unisciCsv(D(), fromCsv(H + '2026-01-01,1,uscita,Carta,   ,x')).impostazioni.categorie.every((c) => c.nome.trim())).toBe(true))
  it('CSV: nome con spazi attorno viene ripulito', () => expect(unisciCsv(D(), fromCsv(H + '2026-01-01,1,uscita,Buoni ,Palestra ,x')).impostazioni.metodi).toContain('Buoni'))
  it.each(['=HYPERLINK("http://x.test/?"&A1,"ok")', '+1+1', '-1+1', '@SUM(A1)', '\t=1+1', '\r=1+1'])('CSV: formula neutralizzata %j', (nota) => {
    const cella = toCsv([mv({ nota })]).split('Altro;')[1].replace(/^"/, '')
    expect(cella).not.toMatch(/^[=+\-@\t\r]/)
  })
  it('CSV: BOM in esportazione (accenti in Excel)', () => expect(toCsv([mv()]).startsWith('\uFEFF')).toBe(true))
})

describe('2 rinomina/elimina', () => {
  it('rinomina su nome con budget orfano: resta il budget della categoria rinominata', () => {
    const d = fromJson(toJson(D({ impostazioni: { ...DEF, budget: { perCategoria: { Benzina: 6000, Carburante: 5 } } } })))
    expect(rinominaVoce(d, 'categoria', 'Benzina', 'Carburante').impostazioni.budget!.perCategoria).toEqual({ Carburante: 6000 })
  })
  it('catena A->B->C e ritorno senza perdite', () => {
    const d = D({ movimenti: [mv({ categoria: 'Benzina', tipo: 'da_dare', chiuso: true })], impostazioni: { ...DEF, budget: { totale: 1, perCategoria: { Benzina: 6000 } } } })
    expect(rinominaVoce(rinominaVoce(rinominaVoce(d, 'categoria', 'Benzina', '__proto__'), 'categoria', '__proto__', 'constructor'), 'categoria', 'constructor', 'Benzina')).toEqual(d)
  })
  it('elimina categoria: niente budget residuo', () => expect(senzaCategoria({ ...DEF, budget: { perCategoria: { Benzina: 1 } } }, 'Benzina')).not.toHaveProperty('budget'))
  it('due schede eliminano i due metodi: l’ultimo resta, e un backup senza metodi si ripristina', () => {
    const d = eliminaVoce(eliminaVoce(D(), 'metodo', 'Carta'), 'metodo', 'Contanti')
    expect(d.impostazioni.metodi).toEqual(['Contanti'])
    expect(fromJson(toJson(D({ impostazioni: { ...DEF, metodi: [] } }))).impostazioni.metodi).toEqual(DEF.metodi)
  })
  it('chiuso sopravvive a modifica nel foglio, e si perde solo cambiando tipo', () => {
    const m = mv({ tipo: 'da_dare', chiuso: true })
    const v = { importo: '1', tipo: m.tipo, metodo: m.metodo, categoria: m.categoria, data: m.data, nota: '', chiuso: true }
    expect(daFoglio(m, v, m.id)).toEqual(m)
    expect(daFoglio(m, { ...v, tipo: 'uscita' }, m.id)).not.toHaveProperty('chiuso')
  })
  it('conBudget con nome categoria vuoto/uguale', () => expect(conBudget(conBudget(DEF, 5, 'Altro'), 7, 'Altro').budget).toEqual({ perCategoria: { Altro: 7 } }))
})

describe('3 parser', () => {
  it.each<[string, object | null]>([
    ['100 stipendio', { tipo: 'entrata', importo: 10000 }], ['-20 lavoro', { tipo: 'uscita', importo: 2000 }], ['0.500', null], ['1.234,56 affitto', { importo: 123456 }], ['+ 100', { tipo: 'entrata', importo: 10000 }],
    ['5', { importo: 500, nota: '' }], ['', null], ['caffè', null], ['0', null], ['-0', null], ['1e5 x', null], ['5 31/12', { data: '2026-12-31' }], ['5 22/12', { data: O }], ['5 1/1/2027', { data: '2027-01-01' }],
    ['5 __proto__', { nota: '__proto__', categoria: 'Altro' }], ['5 constructor', { nota: 'constructor', categoria: 'Altro' }], ['5 <img src=x onerror=alert(1)>', { nota: '<img src=x onerror=alert(1)>' }],
    ['5 🍕🍕', { nota: '🍕🍕' }], ['5 \u202Eabc', { nota: '\u202Eabc' }], ['5 pizza l\'altroieri', { data: '2026-12-20', nota: 'pizza' }],
  ])('%s', (s, a) => a ? expect(p(s)).toMatchObject(a) : expect(p(s)).toBeNull())
  it('apostrofo tipografico: l’altroieri', () => expect(p('5 pizza l’altroieri')).toMatchObject({ data: '2026-12-20' }))
  it('altro ieri (staccato)', () => expect(p('5 pizza altro ieri')).toMatchObject({ data: '2026-12-20' }))
  it('29/2 scritto a gennaio 2028 non diventa 1 marzo', () => expect(p('5 pizza 29/2', [], '2028-01-15')?.data).not.toBe('2027-03-01'))
  it('29/2 il 1 marzo 2028', () => expect(p('5 pizza 29/2', [], '2028-03-01')?.data).toBe('2028-02-29'))
  it('1 000 affitto non vale 1 euro', () => expect(p('1 000 affitto')?.importo ?? null).not.toBe(100))
  it('1€50 non vale 1 euro', () => expect(p('1€50 caffè')?.importo ?? null).not.toBe(100))
  it('metodo di più parole, vince il più lungo', () => {
    const imp = { ...DEF, metodi: ['Contanti', 'Carta', 'Carta di credito', 'Bancomat BPM'] }
    expect(p('5 pizza carta di credito ieri', [], O, imp)).toMatchObject({ metodo: 'Carta di credito', nota: 'pizza', data: '2026-12-21' })
    expect(p('5 pizza bancomat bpm', [], O, imp)).toMatchObject({ metodo: 'Bancomat BPM' })
  })
  it('metodo senza lettere latine', () => expect(p('5 pizza 💳', [], O, { ...DEF, metodi: ['Contanti', '💳'] })?.metodo).toBe('💳'))
  it('storico con categoria rinominata / eliminata', () => {
    const d = rinominaVoce(D({ movimenti: [mv({ nota: 'zzz', categoria: 'Benzina' })] }), 'categoria', 'Benzina', 'Carb')
    expect(p('5 zzz', d.movimenti, O, d.impostazioni)?.categoria).toBe('Carb')
    expect(p('5 zzz', d.movimenti)?.categoria).toBe('Altro')
  })
  it.each([['cifre', '1'.repeat(50000) + 'x'], ['punti', '1' + '.000'.repeat(20000) + ' x'], ['parole', '5 ' + 'a '.repeat(50000)], ['spazi', ' '.repeat(100000) + 'x'], ['segni', '+ '.repeat(50000)], ['dada', 'da '.repeat(50000)]])('input lungo senza blocchi: %s', (nome, s) => {
    const t = performance.now(); p(s); expect(performance.now() - t, nome).toBeLessThan(1000)
  })
})

describe('4 calcoli', () => {
  const per = (tipo: A.TipoPeriodo, o: Partial<A.Periodo> = {}): A.Periodo => ({ tipo, mese: '2026-12', anno: 2026, da: O, a: O, ...o })
  it('TZ con ora legale attiva', () => expect(new Date(2026, 6, 1).getTimezoneOffset()).not.toBe(new Date(2026, 0, 1).getTimezoneOffset()))
  it('ogni giorno 2026-2028: addGiorni/giorniTra coerenti', () => {
    let d = '2026-01-01'
    for (let i = 0; i < 1096; i++) { expect(giorniTra('2026-01-01', d)).toBe(i + 1); expect(addGiorni(addGiorni(d, 1), -1)).toBe(d); expect(dataValida(d)).toBe(true); d = addGiorni(d, 1) }
    expect(d).toBe('2029-01-01')
  })
  it('settimane del cambio ora', () => {
    expect(A.intervallo(per('settimana'), '2026-10-25', [])).toEqual({ da: '2026-10-19', a: '2026-10-25' })
    expect(A.intervallo(per('settimana'), '2026-03-29', [])).toEqual({ da: '2026-03-23', a: '2026-03-29' })
    expect(A.serieCumulata([mv({ data: '2026-10-25' }), mv({ data: '2026-10-26' })], '2026-10-24', '2026-10-27')).toEqual([0, 100, 200, 200])
    expect(A.serieCumulata([mv({ data: '2026-03-29' })], '2026-03-28', '2026-03-30')).toEqual([0, 100, 100])
  })
  it('periodo prima/dopo: vai e torna per ogni giorno e tipo', () => {
    for (let i = 0, o = '2026-01-01'; i < 1096; i++, o = addGiorni(o, 1))
      for (const tipo of ['settimana', 'ultimi-30', 'personalizzato'] as const) {
        const x = per(tipo, { da: addGiorni(o, -3), a: addGiorni(o, 4) })
        const y = A.spostaPeriodo(A.spostaPeriodo(x, -1, o)!, 1, o)!
        expect(A.intervallo(y, o, [])).toEqual(A.intervallo(x, o, []))
        const q = A.periodoPrecedente(x, o)!
        expect(addGiorni(q.fine, 1)).toBe(A.intervallo(x, o, []).da)
        expect(q.a <= q.fine && q.da <= q.a).toBe(true)
      }
  })
  it('29 febbraio 2028', () => {
    expect(A.periodoPrecedente(per('anno', { anno: 2028 }), '2028-02-29')).toEqual({ da: '2027-01-01', a: '2027-02-28', fine: '2027-12-31' })
    expect(A.intervallo(per('mese', { mese: '2028-02' }), '2028-02-29', []).a).toBe('2028-02-29')
    expect(celleMese('2028-02').flat().filter(Boolean)).toHaveLength(29)
    expect(statoBudget([mv({ data: '2028-02-29', importo: 40 })], { ...DEF, budget: { totale: 100 } }, '2028-02', '2028-02-29').totale!.quotaGiorno).toBe(60)
  })
  it('fine anno', () => { expect(spostaMese('2026-12', 1)).toBe('2027-01'); expect(A.intervallo(per('mese-scorso'), '2027-01-31', [])).toEqual({ da: '2026-12-01', a: '2026-12-31' }) })
  it('vuoti', () => {
    expect(A.statistiche([], O, O, O)).toBeNull(); expect(A.stimaFineMese([], '2026-12', O)).toBeNull(); expect(A.serieCumulata([], O, '2026-12-01')).toEqual([])
    expect(A.categorieConDelta([], [], [])).toEqual([]); expect(livello(0, [])).toBe(0); expect(A.statistiche([mv({ data: '2027-05-01' })], '2026-12-01', '2026-12-31', O)).toBeNull()
    expect(giorniAZero([mv()], '2026-12-10', '2026-12-10')).toBe(0)
  })
  it('variazione mese: Calendario uguale ad Analisi', () => {
    const l = [mv({ data: '2026-11-05', importo: 1000 }), mv({ data: '2026-11-30', importo: 9000 }), mv({ data: '2026-12-05', importo: 3000 })]
    const q = A.periodoPrecedente(per('mese'), O)!
    expect(varCal(l, '2026-12', '2026-11', O)).toBe(A.variazione(totali(filtra(l, { da: '2026-12-01', a: O })).uscite, totali(filtra(l, { da: q.da, a: q.a })).uscite).perc)
  })
  it('somme grandi esatte (10.000 da 1 milione di euro)', () => expect(totali(Array.from({ length: 10000 }, () => mv({ importo: 100000001 }))).uscite).toBe(1000000010000))
  it('due importi massimi del foglio: somma esatta', () => {
    const v = { importo: '90071992547409,91', tipo: 'uscita' as const, metodo: 'Carta', categoria: 'Altro', data: O, nota: '', chiuso: false }
    expect(validaFoglio(v) === null).toBe(false) // atteso: un limite ragionevole
  })
  it('euro', () => expect(euro(-123456789).replace(/\s/g, ' ')).toBe('−1.234.567,89 €'))
})

describe('6 nomi speciali', () => {
  it.each(['__proto__', 'constructor', 'toString'])('metodo %s conta in perMetodo e non sporca i prototipi', (metodo) => {
    try {
      const t = totali([mv({ metodo, importo: 700 })])
      expect(Object.entries(t.perMetodo).map(([k, v]) => [k, v.uscite])).toEqual([[metodo, 700]])
      expect(({} as any).uscite).toBeUndefined()
    } finally { for (const o of [Object.prototype, Object, Object.prototype.toString] as any[]) { delete o.uscite; delete o.entrate } }
  })
  it('evidenzia/diario con testo ostile', () => {
    expect(evidenzia('<b>x</b> Perché 🍕', 'perche').join('')).toBe('<b>x</b> Perché 🍕')
    expect(evidenzia('🍕'.repeat(100) + 'zz', 'zz')[1]).toBe('zz')
    expect(cercaDiario({ [O]: 'a.*(' }, { testo: '.*(' })).toEqual([O])
  })
})

describe('5 storage', () => {
  const db = () => { const nome = `c${n++}`; return [idbStorage(nome), idbStorage(nome)] as const }
  it('put paralleli dalle due schede', async () => {
    const [a, b] = db(); await Promise.all([a.putMovimento(mv()), b.putMovimento(mv()), a.putNota(O, 'x'), b.putMovimento(mv())])
    expect((await a.load()).movimenti).toHaveLength(3)
  })
  it('primo avvio contemporaneo', async () => { const [a, b] = db(); await expect(Promise.all([a.load(), b.load()])).resolves.toHaveLength(2) })
  it('trasforma in A mentre B salva: nessuna perdita', async () => {
    let persi = 0
    for (let k = 0; k < 20; k++) {
      const [a, b] = db(); await a.putMovimento(mv({ categoria: 'Benzina' }))
      const nuovo = mv()
      const t = a.trasforma((d) => rinominaVoce(d, 'categoria', 'Benzina', 'Carb'))
      for (let j = 0; j < k; j++) await Promise.resolve()
      await Promise.all([t, b.putMovimento(nuovo)])
      if (!(await a.load()).movimenti.some((m) => m.id === nuovo.id)) persi++
    }
    expect(persi).toBe(0)
  })
  it('modImp in A e in B insieme: restano entrambe le modifiche', async () => {
    const [a, b] = db(); await a.putImpostazioni(DEF)
    const mod = (s: typeof a, nome: string) => s.trasforma((d) => ({ ...d, impostazioni: { ...d.impostazioni, metodi: [...d.impostazioni.metodi, nome] } }))
    await Promise.all([mod(a, 'X'), mod(b, 'Y')])
    expect((await a.load()).impostazioni.metodi).toEqual(expect.arrayContaining(['X', 'Y']))
  })
  it('replaceAll fallito a metà lascia tutto com\'era', async () => {
    const [a] = db(); const v = D({ movimenti: [mv(), mv()], note: { [O]: 'x' }, impostazioni: { ...DEF, budget: { totale: 5 } } }); await a.replaceAll(v)
    await expect(a.replaceAll(D({ movimenti: [mv(), { ...mv(), nota: (() => 1) as never }] }))).rejects.toBeTruthy()
    await expect(a.replaceAll(D({ movimenti: [mv(), {} as never] }))).rejects.toBeTruthy()
    await expect(a.replaceAll(D({ impostazioni: { x: () => 1 } as never }))).rejects.toBeTruthy()
    expect(await a.load()).toEqual(v)
    await a.putMovimento(mv()); expect((await a.load()).movimenti).toHaveLength(3)
  })
  it('Annulla: stesso id, doppio = una sola riga, posizione invariata', async () => {
    const [a] = db(); const l = [mv(), mv(), mv()]; for (const m of l) await a.putMovimento(m)
    await a.deleteMovimento(l[1].id); await Promise.all([a.putMovimento(l[1]), a.putMovimento(l[1])])
    expect((await a.load()).movimenti).toEqual(l)
  })
})

describe('7 prestazioni su 10.000', () => {
  const l = Array.from({ length: 10000 }, (_, i) => mv({ data: addGiorni('2026-12-22', -(i % 1500)), importo: 1 + i, nota: `nota ${i % 700}`, categoria: DEF.categorie[i % 11].nome }))
  const d = D({ movimenti: l }); const csv = toCsv(l)
  const tanti = fromCsv(H + Array.from({ length: 10000 }, (_, i) => `2026-01-01,1,uscita,Carta,cat${i},x`).join('\n'))
  const casi: [string, () => unknown][] = [
    ['parseRapido', () => p('5 nota 12 carta', l)], ['frequenti', () => frequenti(l, O)], ['filtra', () => filtra(l, { testo: 'nota 6' })], ['fromJson', () => fromJson(toJson(d))], ['toCsv', () => toCsv(l)], ['fromCsv', () => fromCsv(csv)],
    ['unisciCsv 11 cat', () => unisciCsv(d, l)], ['unisciCsv 10.000 cat diverse', () => unisciCsv(d, tanti)], ['serie 92gg', () => A.serieCumulata(l, '2026-10-01', O)], ['uscitePerMese', () => A.uscitePerMese(l, '2022-01-01', O)], ['statistiche', () => A.statistiche(l, '2022-01-01', O, O)], ['primiGiorni', () => primiGiorni(l, 31)], ['rinomina', () => rinominaVoce(d, 'categoria', 'Benzina', 'X')], ['totali', () => totali(l)],
  ]
  it.each(casi)('%s', (nome, f) => { f(); const t = performance.now(); f(); const ms = performance.now() - t; expect(ms, nome).toBeLessThan(1500) })
})
