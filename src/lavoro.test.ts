import { describe, expect, it } from 'vitest'
import { daCronologia } from './stato'
import { fromCsv, fromJson, toCsv, toJson, unisciCsv } from './backup'
import { filtra, totali } from './calc'
import { annullaPagato, lavoroIniziale, segnaPagato, anniLavoro, daAvere, eLavoro, lavoroPulito, leggiOre, pagato, riepilogo, ultimoLavoro } from './lavoro'
import { campiLavoro, conLavoro, daFoglio, importoDaOre, propostaIniziale, validaFoglio, type ValoriFoglio } from './oggi'
import { IMPOSTAZIONI_DEFAULT, type Dati, type Movimento } from './types'

let n = 0
const m = (x: Partial<Movimento>): Movimento => ({ id: `id${++n}`, data: '2026-07-14', importo: 1000, tipo: 'entrata', metodo: 'Contanti', categoria: 'Lavoro', nota: '', ...x })

const movs = [
  m({ importo: 8000, lavoro: { nome: 'Giardino', ore: 8, paga: 1000, dal: '2026-07-08', al: '2026-07-12' } }),
  m({ importo: 2000 }), // senza ore
  m({ importo: 9000, tipo: 'da_avere', lavoro: { nome: 'Giardino', ore: 9 } }),
  m({ importo: 3000, tipo: 'uscita', categoria: 'Benzina' }),
  m({ data: '2025-12-30', importo: 5000, lavoro: { nome: 'giardino', ore: 4 } }),
]
const dati: Dati = { movimenti: movs, note: {}, impostazioni: IMPOSTAZIONI_DEFAULT }

describe('da avere', () => {
  it('non conta in entrate, uscite, saldo né metodi', () => {
    const t = totali([m({ tipo: 'da_avere', importo: 700 })])
    expect(t).toMatchObject({ entrate: 0, uscite: 0, saldo: 0, daAvere: 700, daDare: 0 })
    expect(Object.keys(t.perMetodo)).toEqual([])
  })
  it('pagato: entrata di oggi, il periodo lavorato resta', () => {
    const p = pagato(m({ tipo: 'da_avere', lavoro: { dal: '2026-07-01' } }), '2026-08-02')
    expect(p).toMatchObject({ tipo: 'entrata', data: '2026-08-02', lavoro: { dal: '2026-07-01' } })
    expect(daAvere([p])).toEqual([])
  })
})

describe('vista lavoro', () => {
  it('riconosce per categoria o per dati del lavoro, mai le uscite', () => {
    expect(eLavoro(m({}))).toBe(true)
    expect(eLavoro(m({ categoria: 'Stipendio', lavoro: {} }))).toBe(true)
    expect(eLavoro(m({ categoria: 'Altro' }))).toBe(false)
    expect(eLavoro(m({ tipo: 'uscita', lavoro: {} }))).toBe(false)
  })
  it('media solo con le ore, guadagnato − speso = rimasto, da avere escluso', () => {
    expect(riepilogo(movs.slice(0, 4))).toEqual({ ore: 8, guadagnato: 10000, speso: 3000, rimasto: 7000, media: 1000, senzaOre: 1 })
  })
  it('divide per anno di pagamento, mese e lavoro', () => {
    const [a, b] = anniLavoro(movs, '2026')
    expect([a.anno, b.anno]).toEqual(['2026', '2025'])
    expect(a.mesi.map((x) => x.mese)).toEqual(['2026-07'])
    expect(a.lavori.map((x) => [x.nome, x.guadagnato])).toEqual([['Giardino', 8000], ['', 2000]])
    expect(b.media).toBe(1250)
  })
  it('ripropone nome e paga dell’ultima registrazione', () => {
    expect(ultimoLavoro(movs)).toEqual({ nome: 'Giardino', paga: 1000 })
    expect(leggiOre('7,5')).toBe(7.5)
    expect(leggiOre('0')).toBeNull()
  })
  it('la ricerca trova il nome del lavoro', () => {
    expect(filtra(movs, { testo: 'giardino' })).toHaveLength(3)
  })
})

describe('backup e CSV', () => {
  it('il JSON conserva il campo lavoro, anche vuoto, e il tipo da avere', () => {
    expect(fromJson(toJson(dati)).movimenti).toEqual(movs)
    const vuoto = { ...dati, movimenti: [m({ categoria: 'Altro', lavoro: {} })] }
    expect(fromJson(toJson(vuoto)).movimenti).toEqual(vuoto.movimenti)
  })
  it('campi del lavoro rovinati si scartano senza perdere il movimento', () => {
    const rotto = { ...dati, movimenti: [{ ...movs[0], lavoro: { nome: 'A', ore: -1, paga: 1.5, dal: 'boh' } }] }
    expect(fromJson(JSON.stringify(rotto)).movimenti[0].lavoro).toEqual({ nome: 'A' })
  })
  it('un backup senza lavoro resta identico', () => {
    const vecchio = { ...dati, movimenti: [movs[3]] }
    expect(fromJson(toJson(vecchio)).movimenti[0]).not.toHaveProperty('lavoro')
  })
  it('CSV: andata e ritorno con il lavoro', () => {
    const tornati = fromCsv(toCsv(movs))
    const senzaId = (l: Movimento[]) => l.map((x) => ({ ...x, id: "" })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    expect(senzaId(tornati)).toEqual(senzaId(movs))
    expect(unisciCsv(dati, tornati).movimenti).toHaveLength(movs.length * 2)
  })
  it('CSV vecchio a sei colonne si legge ancora', () => {
    const [x] = fromCsv('data,importo,tipo,metodo,categoria,nota\n2026-01-02,1.50,uscita,Contanti,Altro,x')
    expect(x).toMatchObject({ importo: 150, nota: 'x' })
    expect(x).not.toHaveProperty('lavoro')
    expect(() => fromCsv('data;importo;tipo;metodo;categoria;nota;lavoro;ore;paga;dal;al\n2026-01-02;1;entrata;Contanti;Lavoro;;;abc;;;')).toThrow('lavoro')
  })
})

describe('foglio: campi del lavoro', () => {
  const v: ValoriFoglio = { importo: '80', tipo: 'entrata', metodo: 'Contanti', categoria: 'Lavoro', data: '2026-07-14', nota: '', chiuso: false, lavoro: { nome: ' Giardino ', ore: '8', paga: '10', dal: '', al: '' } }
  const vuoti = campiLavoro()

  it('salva nome, ore e paga in centesimi', () => {
    expect(daFoglio({}, v, 'a').lavoro).toEqual({ nome: 'Giardino', ore: 8, paga: 1000 })
  })
  it(' senza niente il campo non c’è', () => {
    expect(daFoglio({}, { ...v, lavoro: vuoti }, 'a')).not.toHaveProperty('lavoro')
    expect(daFoglio({ categoria: 'Paghe', lavoro: {} }, { ...v, categoria: 'Paghe', lavoro: vuoti }, 'a').lavoro).toEqual({})
    expect(daFoglio({ lavoro: {} }, { ...v, lavoro: vuoti }, 'a')).not.toHaveProperty('lavoro')
  })
  it('cambiando categoria o tipo i dati del lavoro si perdono', () => {
    const prima = daFoglio({}, v, 'a')
    expect(daFoglio(prima, { ...v, categoria: 'Altro', lavoro: undefined }, 'a')).not.toHaveProperty('lavoro')
    expect(daFoglio(prima, { ...v, tipo: 'uscita', lavoro: undefined }, 'a')).not.toHaveProperty('lavoro')
  })
  it('categoria rinominata: i campi restano', () => {
    expect(conLavoro({ categoria: 'Paghe', lavoro: {} }, 'entrata', 'Paghe')).toBe(true)
    expect(conLavoro({}, 'entrata', 'Paghe')).toBe(false)
    expect(conLavoro({ categoria: 'Lavoro' }, 'uscita', 'Lavoro')).toBe(false)
  })
  it('importo = ore × paga, senza toccare una cifra scritta a mano', () => {
    const l = (ore: string) => ({ ...vuoti, ore, paga: '10' })
    expect(importoDaOre('', '', l('7,5'))).toEqual({ importo: '75,00', applicata: '75,00' })
    expect(importoDaOre('75,00', '75,00', l('8')).importo).toBe('80,00')
    expect(importoDaOre('75,00', '75,00', l('')).importo).toBe('75,00')
    // 10 € scritti a mano: battendo "12" si passa da "1", che fa 10
    const a = importoDaOre('10,00', '', l('1'))
    expect(importoDaOre(a.importo, a.applicata, l('12')).importo).toBe('10,00')
    expect(propostaIniziale('75,00', l('7,5'))).toBe('75,00')
  })
  it('segnala ore, paga e periodo sbagliati', () => {
    expect(validaFoglio({ ...v, lavoro: { ...vuoti, ore: 'x' } })?.campo).toBe('ore')
    expect(validaFoglio({ ...v, lavoro: { ...vuoti, paga: 'x' } })?.campo).toBe('paga')
    expect(validaFoglio({ ...v, lavoro: { ...vuoti, dal: '2026-07-02', al: '2026-07-01' } })?.campo).toBe('al')
  })
})

describe('pagato e annulla sui dati riletti', () => {
  const atteso = m({ tipo: 'da_avere', data: '2026-07-01', lavoro: { ore: 3 } })
  const d: Dati = { ...dati, movimenti: [atteso] }
  it('il giorno di prima resta come periodo; annulla lo toglie', () => {
    const p = segnaPagato(d, atteso.id, '2026-08-02')
    expect(p.movimenti[0]).toMatchObject({ tipo: 'entrata', data: '2026-08-02', lavoro: { ore: 3, dal: '2026-07-01', al: '2026-07-01' } })
    expect(annullaPagato(p, atteso).movimenti).toEqual([atteso])
  })
  it('doppio tocco o movimento eliminato: niente', () => {
    const p = segnaPagato(d, atteso.id, '2026-08-02')
    expect(segnaPagato(p, atteso.id, '2026-09-01')).toBe(p)
    const vuoto = { ...d, movimenti: [] }
    expect(annullaPagato(vuoto, atteso)).toBe(vuoto)
  })
})

describe('CSV a 11 colonne', () => {
  const testa = 'data;importo;tipo;metodo;categoria;nota;lavoro;ore;paga;dal;al\n'
  it('accetta le celle vuote in fondo tagliate', () => {
    expect(fromCsv(`${testa}2026-01-02;80;entrata;Contanti;Lavoro;;Orto;8`)[0].lavoro).toEqual({ nome: 'Orto', ore: 8 })
  })
  it('rifiuta i dati del lavoro su una spesa', () => {
    expect(() => fromCsv(`${testa}2026-01-02;8;uscita;Contanti;Altro;;Orto`)).toThrow('lavoro')
  })
})

describe('riproporre nome e paga', () => {
  const l = [m({ data: '2026-01-01', lavoro: { nome: 'Orto', paga: 1000 } }), m({ data: '2026-02-01', lavoro: { nome: 'Bar', paga: 1200 } })]
  it('solo in un foglio vuoto: modifica e Duplica non aggiungono niente', () => {
    expect(lavoroIniziale(l, {})).toEqual({ nome: 'Bar', paga: 1200 })
    expect(lavoroIniziale(l, { importo: 8000, lavoro: { nome: 'Orto', ore: 8 } })).toEqual({ nome: 'Orto', ore: 8 })
    expect(lavoroIniziale(l, { importo: 10000 })).toBeUndefined()
    expect(lavoroIniziale(l, l[0])).toBe(l[0].lavoro)
  })
  it('mai la paga di un altro lavoro', () => {
    const x = [...l, m({ data: '2026-03-01', lavoro: { nome: 'Bar' } }), m({ data: '2026-04-01', lavoro: { nome: 'Nuovo' } })]
    expect(ultimoLavoro(x.slice(0, 3))).toEqual({ nome: 'Bar', paga: 1200 })
    expect(ultimoLavoro(x)).toEqual({ nome: 'Nuovo', paga: undefined })
    expect(ultimoLavoro(x, 'orto').paga).toBe(1000)
    expect(ultimoLavoro(x, 'Or').paga).toBeUndefined()
  })
})

describe('casi limite dai file', () => {
  it('le ore si arrotondano a due decimali, lo zero si scarta', () => {
    expect(lavoroPulito({ ore: 7.333 })).toEqual({ ore: 7.33 })
    expect(lavoroPulito({ ore: 0.001 })).toEqual({})
  })
  it('CSV con “dal” dopo “al” rifiutato', () => {
    expect(() => fromCsv('data;importo;tipo;metodo;categoria;nota;lavoro;ore;paga;dal;al\n2026-01-01;1;entrata;Carta;Lavoro;;;;;2026-05-05;2026-01-01')).toThrow('lavoro')
  })
})

it('ricaricando si resta nella vista Lavoro', () => {
  expect(daCronologia({ sezione: 'Movimenti', vistaMov: 'lavoro' })).toEqual({ sezione: 'Movimenti', lavoro: true })
  expect(daCronologia({ sezione: 'Movimenti', vistaMov: 'movimenti' })).toEqual({ sezione: 'Movimenti' })
})
