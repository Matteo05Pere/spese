import { unisciNota, type Storage } from './storage'
import { IMPOSTAZIONI_DEFAULT, type Dati, type Impostazioni, type Movimento } from './types'

/** chiave ('m:<id>', 'n:<data>', 'imp') -> valore in JSON canonico */
export type Righe = Record<string, string>

export interface Remoto {
  /** id dell'utente che ha fatto l'accesso, null se nessuno */
  utente(): Promise<string | null>
  /** TUTTE le righe dell'utente, oppure un errore: un elenco parziale sembrerebbe una cancellazione */
  leggi(): Promise<Righe>
  scrivi(utente: string, metti: Righe, togli: string[]): Promise<void>
}

/** JSON con le chiavi in ordine: il database le riordina, e il confronto è fra testi. */
export const canonico = (x: unknown): string =>
  JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v))

export function inRighe(d: Dati): Righe {
  const r: Righe = { imp: canonico(d.impostazioni) }
  for (const m of d.movimenti) r[`m:${m.id}`] = canonico(m)
  for (const [data, testo] of Object.entries(d.note)) r[`n:${data}`] = canonico(testo)
  return r
}

function daRighe(r: Righe): Dati {
  const movimenti: Movimento[] = []
  const note: Record<string, string> = {}
  for (const [k, v] of Object.entries(r))
    if (k.startsWith('m:')) movimenti.push(JSON.parse(v))
    else if (k.startsWith('n:')) note[k.slice(2)] = JSON.parse(v)
  movimenti.sort((a, b) => (a.id < b.id ? -1 : 1)) // l'id è ordinato per tempo: resta l'ordine d'inserimento
  return { movimenti, note, impostazioni: r.imp ? JSON.parse(r.imp) : structuredClone(IMPOSTAZIONI_DEFAULT) }
}

/** Primo collegamento di un dispositivo con impostazioni sue: non si perde nessun metodo o categoria. */
function unisciImp(a: Impostazioni, b: Impostazioni): Impostazioni {
  const nomi = new Set(a.categorie.map((c) => c.nome))
  return { ...b, ...a, metodi: [...new Set([...a.metodi, ...b.metodi])], categorie: [...a.categorie, ...b.categorie.filter((c) => !nomi.has(c.nome))] }
}

/** Unione a tre vie, riga per riga: chi è cambiato rispetto a `base` vince. */
export function fondi(base: Righe, locale: Righe, remoto: Righe): Righe {
  if (!remoto.imp) base = {} // cloud vuoto o azzerato: non è una cancellazione, si ricarica tutto
  const out: Righe = {}
  for (const k of new Set([...Object.keys(locale), ...Object.keys(remoto)])) {
    const b = base[k], l = locale[k], r = remoto[k]
    const intatto = l === b || (k === 'imp' && b === undefined && r !== undefined && l === canonico(IMPOSTAZIONI_DEFAULT))
    let v: string | undefined
    if (l === r || r === b) v = l
    else if (intatto) v = r
    // cambiati tutti e due
    else if (k.startsWith('n:') && l && r) v = canonico(unisciNota(b ? JSON.parse(b) : '', JSON.parse(r), JSON.parse(l)))
    else if (k === 'imp' && b === undefined) v = canonico(unisciImp(JSON.parse(r), JSON.parse(l)))
    else v = l ?? r // una modifica vince su una cancellazione; fra due modifiche vince questo dispositivo
    if (v !== undefined) out[k] = v
  }
  return out
}

/**
 * shortcut: rilegge tutto a ogni sincronizzazione (pochi MB dopo anni) e due dispositivi che scrivono la stessa riga
 * nello stesso istante tengono l'ultima; servirebbero versioni per riga se gli utenti diventassero più d'uno.
 * `prima` riceve i dati locali prima del primo collegamento: lì si fa il backup.
 */
export async function sincronizza(locale: Storage, remoto: Remoto, prima: (d: Dati) => void): Promise<{ cambiati: boolean } | null> {
  const utente = await remoto.utente()
  if (!utente) return null
  const salvata = await locale.leggiBase()
  const base = salvata?.utente === utente ? salvata.righe : undefined
  if (!base) prima(await locale.load())
  const lontano = await remoto.leggi()
  let unite: Righe = {}
  let cambiati = false
  await locale.trasforma((d) => {
    const qui = inRighe(d)
    unite = fondi(base ?? {}, qui, lontano)
    cambiati = canonico(qui) !== canonico(unite)
    return cambiati ? daRighe(unite) : d
  })
  const metti = Object.fromEntries(Object.entries(unite).filter(([k, v]) => lontano[k] !== v))
  const togli = Object.keys(lontano).filter((k) => !(k in unite))
  if (Object.keys(metti).length || togli.length) await remoto.scrivi(utente, metti, togli)
  await locale.scriviBase({ utente, righe: unite })
  return { cambiati }
}
