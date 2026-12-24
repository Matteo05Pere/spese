import { IMPOSTAZIONI_DEFAULT, type Dati, type Impostazioni, type Movimento } from './types'

/** L'UI parla solo con questa interfaccia: IndexedDB oggi, cloud (fase 7) domani. */
export interface Storage {
  load(): Promise<Dati>
  putMovimento(m: Movimento): Promise<void>
  deleteMovimento(id: string): Promise<void>
  /** Testo vuoto = cancella. Con `base` (il testo da cui si è partiti) non sovrascrive una nota cambiata nel frattempo: vedi unisciNota. Restituisce il testo salvato. */
  putNota(data: string, testo: string, base?: string): Promise<string>
  putImpostazioni(i: Impostazioni): Promise<void>
  replaceAll(d: Dati): Promise<void>
  /**
   * Legge, modifica e riscrive in una sola transazione: un'altra scheda non può scrivere in mezzo.
   * `fn` è sincrona e non modifica `d`; le parti restituite con lo stesso riferimento non vengono riscritte.
   */
  trasforma(fn: (d: Dati) => Dati): Promise<Dati>
  /** Ciò che cloud e dispositivo avevano in comune all'ultima sincronizzazione. Sta nello stesso DB dei dati: se spariscono loro sparisce anche lui. */
  leggiBase(): Promise<Base | undefined>
  scriviBase(b: Base): Promise<void>
}

export interface Base {
  utente: string
  righe: Record<string, string> // chiave -> valore in JSON canonico
}

/** La nota da salvare quando si è partiti da `base` e nel DB ora c'è `attuale`: se un'altra scheda l'ha cambiata si tengono entrambi i testi. */
export function unisciNota(base: string | undefined, attuale: string, nuovo: string): string {
  if (base === undefined || attuale === base || nuovo.startsWith(attuale)) return nuovo
  if (attuale.startsWith(nuovo) || attuale.endsWith(`\n\n${nuovo}`)) return attuale
  if (base && attuale.endsWith(`\n\n${base}`)) return attuale.slice(0, -base.length) + nuovo // già unita: si aggiorna solo la propria parte
  return `${attuale}\n\n${nuovo}`
}

export function memoryStorage(): Storage {
  let base: Base | undefined
  let d: Dati = { movimenti: [], note: {}, impostazioni: structuredClone(IMPOSTAZIONI_DEFAULT) }
  return {
    load: async () => structuredClone(d),
    putMovimento: async (m) => {
      d.movimenti = [...d.movimenti.filter((x) => x.id !== m.id), m]
    },
    deleteMovimento: async (id) => {
      d.movimenti = d.movimenti.filter((x) => x.id !== id)
    },
    putNota: async (data, testo, base) => {
      const n = unisciNota(base, d.note[data] ?? '', testo)
      if (n) d.note[data] = n
      else delete d.note[data]
      return n
    },
    putImpostazioni: async (i) => {
      d.impostazioni = structuredClone(i)
    },
    replaceAll: async (n) => {
      d = structuredClone(n)
    },
    trasforma: async (fn) => structuredClone((d = structuredClone(fn(d)))),
    leggiBase: async () => structuredClone(base),
    scriviBase: async (b) => void (base = structuredClone(b)),
  }
}

const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => ko(r.error))))
const fine = (t: IDBTransaction) => new Promise<void>((ok, ko) => ((t.oncomplete = () => ok()), (t.onerror = () => ko(t.error)), (t.onabort = () => ko(t.error))))

export function idbStorage(nome = 'spese'): Storage {
  const open = () =>
    new Promise<IDBDatabase>((ok, ko) => {
      const r = indexedDB.open(nome, 1)
      r.onupgradeneeded = () => {
        r.result.createObjectStore('movimenti', { keyPath: 'id' })
        r.result.createObjectStore('note') // chiave = data
        r.result.createObjectStore('meta') // chiave 'impostazioni'
      }
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
  let db: Promise<IDBDatabase> | undefined
  const tx = async (stores: string[], mode: IDBTransactionMode) => {
    try {
      return (await (db ??= open())).transaction(stores, mode)
    } catch (e) {
      db = undefined // al prossimo tentativo riapre invece di restare bloccato sull'errore
      throw e
    }
  }

  const TUTTI = ['movimenti', 'note', 'meta']
  const leggi = async (t: IDBTransaction): Promise<Dati> => {
    const [movimenti, chiavi, valori, imp] = await Promise.all([
      req(t.objectStore('movimenti').getAll() as IDBRequest<Movimento[]>),
      req(t.objectStore('note').getAllKeys() as IDBRequest<string[]>),
      req(t.objectStore('note').getAll() as IDBRequest<string[]>),
      req(t.objectStore('meta').get('impostazioni') as IDBRequest<Impostazioni | undefined>),
    ])
    return { movimenti, note: Object.fromEntries(chiavi.map((k, i) => [k, valori[i]])), impostazioni: imp ?? structuredClone(IMPOSTAZIONI_DEFAULT) }
  }
  const trasforma = async (fn: (d: Dati) => Dati) => {
    const t = await tx(TUTTI, 'readwrite')
    const finita = fine(t)
    finita.catch(() => {}) // se si annulla qui sotto, l'errore utile è quello rilanciato
    let n: Dati
    try {
      const d = await leggi(t)
      n = fn(d)
      const [movimenti, note, meta] = TUTTI.map((s) => t.objectStore(s))
      if (n.movimenti !== d.movimenti) movimenti.clear(), n.movimenti.forEach((m) => movimenti.put(m))
      if (n.note !== d.note) note.clear(), Object.entries(n.note).forEach(([k, v]) => note.put(v, k))
      if (n.impostazioni !== d.impostazioni) meta.put(n.impostazioni, 'impostazioni')
    } catch (e) {
      try {
        t.abort() // niente commit a metà: i vecchi dati restano
      } catch {
        // già annullata dal browser
      }
      throw e
    }
    await finita
    return n
  }

  return {
    load: async () => leggi(await tx(TUTTI, 'readonly')),
    trasforma,
    async putMovimento(m) {
      const t = await tx(['movimenti'], 'readwrite')
      t.objectStore('movimenti').put(m)
      await fine(t)
    },
    async deleteMovimento(id) {
      const t = await tx(['movimenti'], 'readwrite')
      t.objectStore('movimenti').delete(id)
      await fine(t)
    },
    async putNota(data, testo, base) {
      const t = await tx(['note'], 'readwrite')
      const finita = fine(t)
      finita.catch(() => {})
      const note = t.objectStore('note')
      const n = unisciNota(base, (await req(note.get(data) as IDBRequest<string | undefined>)) ?? '', testo)
      n ? note.put(n, data) : note.delete(data)
      await finita
      return n
    },
    async putImpostazioni(i) {
      const t = await tx(['meta'], 'readwrite')
      t.objectStore('meta').put(i, 'impostazioni')
      await fine(t)
    },
    replaceAll: async (d) => void (await trasforma(() => d)),
    leggiBase: async () => req((await tx(['meta'], 'readonly')).objectStore('meta').get('sync') as IDBRequest<Base | undefined>),
    async scriviBase(b) {
      const t = await tx(['meta'], 'readwrite')
      t.objectStore('meta').put(b, 'sync')
      await fine(t)
    },
  }
}
