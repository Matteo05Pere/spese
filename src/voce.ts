import { parseRapido, type Bozza } from './parse'
import type { Impostazioni, Movimento } from './types'

const NUMERI: Record<string, number> = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, quindici: 15, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, cento: 100 }
const N = String.raw`\d+(?:[.,]\d+)*`
const MESI = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre'
// numeri che non sono soldi: orari prima, unità di misura dopo
const PRIMA_NO = /(?:^|\s)(?:alle|dalle|fino alle|ore|le|il|all')\s*$/
const DOPO_NO = new RegExp(String.raw`^\s*(?:km|chilometr|litr|or[ae]\b|minut|giorn|chil[io]\b|kg|grammi|%|di (?:notte|mattina|sera)|${MESI})`)
// entrate, debiti e investimenti non si indovinano dalla voce: restano solo nella nota
const NON_SPESA = /(?:^|\s)(?:ricevut|guadagnat|incassat|stipendio|mi (?:ha|hanno) (?:dat|pagat|restituit)|mi dev|da avere|da dare|devo|dobbiamo|prestat|investit|investimento|dare(?:\s|$)|non ho|me li (?:ri|restitu))/
const DATA = /(?:^|\s)(l'altro ieri|altro ieri|altroieri|ieri|oggi|\d{1,2}\/\d{1,2}(?:\/\d{4})?)(?=$|[\s,])/g
const RIEMPITIVI = new Set('ho hai abbiamo speso spesi pagato pagata comprato preso fatto circa e poi anche inoltre altri euro centesimi invece ma'.split(' '))
const INIZIALI = /^(?:(?:di|del|della|dei|delle|per|da|al|allo|alla|ai|in|a|un|uno|una|il|lo|la|le|i|gli|con|nel|nella)\s+|(?:all'|dell'|l'|un')\s*)+/

const normalizza = (t: string) =>
  t
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(new RegExp(String.raw`€\s*(${N})`, 'g'), '$1 euro')
    .replace(/€/g, ' euro')
    .replace(new RegExp(String.raw`(?:(?:il|l') ?)?(?<![\d/])(\d{1,2}) (${MESI})(?: (\d{4}))?`, 'g'), (_, g, m, a) => `${g}/${MESI.split('|').indexOf(m) + 1}${a ? `/${a}` : ''}`)
    .replace(/(?:^|(?<=\s))(?:stamattina|stasera|stanotte|questa (?:mattina|sera)|(?<=ieri )(?:sera|mattina|pomeriggio))(?=$|[\s,.])/g, ' ')
    .replace(new RegExp(String.raw`(^|\s)(${Object.keys(NUMERI).join('|')})(?=\s+euro\b)`, 'g'), (_, s, p) => s + NUMERI[p])
    // "12 euro e 50" = 12,50 — ma "10 euro e 20 di benzina" sono due spese
    .replace(/(\d+) euro e (\d\d)(?: centesimi|(?!\d|[,.]\d| euro| di | per ))/g, '$1,$2 euro')
    .replace(/(\d+) e (\d\d) euro/g, '$1,$2 euro')

interface Importo {
  valore: string
  da: number
  a: number
}

/** `certo` = nella frase c'è già "euro" o "ho speso": allora anche "20 di benzina" è un importo. */
function importi(c: string, certo: boolean): Importo[] {
  const out: Importo[] = []
  for (const m of c.matchAll(new RegExp(String.raw`(?<![\d/.,])${N}(?![\d/])`, 'g'))) {
    const prima = c.slice(0, m.index), dopo = c.slice(m.index + m[0].length)
    if (PRIMA_NO.test(prima) || DOPO_NO.test(dopo)) continue
    const euro = /^\s*euro\b/.exec(dopo)
    // "…e 30 con la carta": in una frase di soldi basta che il numero apra il pezzo
    const apre = !prima.trim() && /^\s*(?:con|in|al|alla|allo)\s/.test(dopo)
    if (euro || /(?:speso|spesi|pagato|altri)\s+$/.test(prima) || (certo && (apre || /^\s*(?:di|per)\s/.test(dopo))))
      out.push({ valore: m[0], da: m.index, a: m.index + m[0].length + (euro?.[0].length ?? 0) })
  }
  return out
}

const parlaDiSoldi = (t: string) => /\d\s*euro\b|(?:speso|spesi|pagato)\s+\d/.test(t)

/** Una clausola per importo: i pezzi senza importo ("pane e…", "…, con la carta") si attaccano al vicino. */
function clausole(frase: string, metodi: string[]): string[] {
  const certo = parlaDiSoldi(frase)
  const out: string[] = []
  let attesa = ''
  for (const pezzo of frase.split(/,(?!\d)|\s(?:e|poi|ma|mentre)\s/)) {
    const trovati = importi(pezzo, certo)
    if (!trovati.length) {
      const utile = metodi.some((m) => pezzo.includes(m)) || new RegExp(DATA.source).test(pezzo)
      if (out.length && utile) out[out.length - 1] += ` ${pezzo}`
      else if (!/(?:^|\s)(?:ho|sono|abbiamo|siamo)(?:\s|$)/.test(pezzo) || utile) attesa += `${pezzo} `
      continue
    }
    // più importi senza "e" in mezzo: si taglia dopo ogni importo se il nome viene prima, altrimenti prima
    const nomePrima = descrizione(pezzo.slice(0, trovati[0].da)) !== ''
    let inizio = 0
    trovati.slice(1).forEach((t, i) => {
      const taglio = nomePrima ? trovati[i].a : t.da
      out.push(attesa + pezzo.slice(inizio, taglio))
      attesa = ''
      inizio = taglio
    })
    out.push(attesa + pezzo.slice(inizio))
    attesa = ''
  }
  return out
}

function descrizione(t: string) {
  return t
    .replace(/(?:^|\s)(?:alle|dalle|ore) \d+(?:[:.]\d+)?(?=$|[\s,])/g, ' ')
    .split(/[\s,]+/)
    .filter((p) => p && !RIEMPITIVI.has(p))
    .join(' ')
    .replace(INIZIALI, '')
    .replace(/(?:\s+(?:di|da|per|a|con|in))+$/, '')
}

/** Le spese dette a voce. `saltate` = importi capiti ma che non sono uscite sicure (restano nella nota). */
export function estraiSpese(testo: string, imp: Impostazioni, oggi: string, base = oggi, storico: Movimento[] = []): { spese: Bozza[]; saltate: number } {
  const spese: Bozza[] = []
  let saltate = 0
  const metodi = imp.metodi.map((m) => m.toLowerCase())
  const scappa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const conMetodo = (m: string) => new RegExp(String.raw`(?:^|\s)(?:pagat[oia] )?(?:(?:con|in|col|sulla|dalla)(?: la| il| i| le)? )?${scappa(m)}(?=$|[\s,])`, 'g')
  const usati = (t: string) => metodi.filter((m) => conMetodo(m).test(t))
  const date = (t: string) => [...t.matchAll(DATA)].map((m) => m[1])

  for (const frase of normalizza(testo).split(/[;!?\n]|\.(?!\d)/)) {
    const dellaFrase = { metodi: usati(frase), date: date(frase) }
    for (const c of clausole(frase, metodi)) {
      const certo = parlaDiSoldi(frase)
      if (NON_SPESA.test(c)) {
        saltate += importi(c, certo).length
        continue
      }
      const metodo = dellaFrase.metodi.length === 1 ? dellaFrase.metodi[0] : usati(c)[0]
      const data = dellaFrase.date.length === 1 ? dellaFrase.date[0] : date(c)[0]
      let resto = c.replace(DATA, ' ')
      for (const m of metodi) resto = resto.replace(conMetodo(m), ' ')
      const [importo] = importi(resto, certo)
      if (!importo) continue
      const nota = descrizione(`${resto.slice(0, importo.da)} ${resto.slice(importo.a)}`)
      const quando = data?.replace(/^l'altro ieri$|^altro ieri$/, 'altroieri') ?? ''
      // il "-" tiene la voce un'uscita anche se la nota cade nella categoria Lavoro
      const b = parseRapido(`-${importo.valore} ${nota} ${metodo ?? ''} ${quando}`, imp, oggi, base, storico)
      if (b?.tipo === 'uscita') spese.push(b)
      else saltate++
    }
  }
  return { spese, saltate }
}

/** Le spese della nota che non sono già fra i movimenti (stesso giorno, importo e testo): ripremere non le raddoppia. */
export function speseNuove(spese: Bozza[], movimenti: Movimento[]): Bozza[] {
  const chiave = (m: Bozza | Movimento) => `${m.data}|${m.importo}|${m.nota.toLowerCase()}`
  const gia = new Map<string, number>()
  for (const m of movimenti) gia.set(chiave(m), (gia.get(chiave(m)) ?? 0) + 1)
  return spese.filter((s) => {
    const n = gia.get(chiave(s)) ?? 0
    if (n) gia.set(chiave(s), n - 1)
    return !n
  })
}
