import { describe, expect, it } from 'vitest'
import { fromCsv, fromJson, toCsv, toJson, unisciCsv } from './backup'
import { filtra, totali } from './calc'
import { anniLavoro, daAvere, eLavoro, leggiOre, pagato, riepilogo, ultimoLavoro } from './lavoro'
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
    const [a, b] = anniLavoro(movs)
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
    const senzaId = (l: Movimento[]) => l.map(({ id: _, ...r }) => r).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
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
