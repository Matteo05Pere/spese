import { IMPOSTAZIONI_DEFAULT, type Dati, type Impostazioni, type Movimento } from './types'

/** L'UI parla solo con questa interfaccia: IndexedDB oggi, cloud (fase 7) domani. */
export interface Storage {
  load(): Promise<Dati>
  putMovimento(m: Movimento): Promise<void>
  deleteMovimento(id: string): Promise<void>
  putNota(data: string, testo: string): Promise<void> // testo vuoto = cancella
  putImpostazioni(i: Impostazioni): Promise<void>
  replaceAll(d: Dati): Promise<void>
}

export function memoryStorage(): Storage {
  let d: Dati = { movimenti: [], note: {}, impostazioni: structuredClone(IMPOSTAZIONI_DEFAULT) }
  return {
    load: async () => structuredClone(d),
    putMovimento: async (m) => {
      d.movimenti = [...d.movimenti.filter((x) => x.id !== m.id), m]
    },
    deleteMovimento: async (id) => {
      d.movimenti = d.movimenti.filter((x) => x.id !== id)
    },
    putNota: async (data, testo) => {
      if (testo) d.note[data] = testo
      else delete d.note[data]
    },
    putImpostazioni: async (i) => {
      d.impostazioni = structuredClone(i)
    },
    replaceAll: async (n) => {
      d = structuredClone(n)
    },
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

  return {
    async load() {
      const t = await tx(['movimenti', 'note', 'meta'], 'readonly')
      const [movimenti, chiavi, valori, imp] = await Promise.all([
        req(t.objectStore('movimenti').getAll() as IDBRequest<Movimento[]>),
        req(t.objectStore('note').getAllKeys() as IDBRequest<string[]>),
        req(t.objectStore('note').getAll() as IDBRequest<string[]>),
        req(t.objectStore('meta').get('impostazioni') as IDBRequest<Impostazioni | undefined>),
      ])
      return {
        movimenti,
        note: Object.fromEntries(chiavi.map((k, i) => [k, valori[i]])),
        impostazioni: imp ?? structuredClone(IMPOSTAZIONI_DEFAULT),
      }
    },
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
    async putNota(data, testo) {
      const t = await tx(['note'], 'readwrite')
      testo ? t.objectStore('note').put(testo, data) : t.objectStore('note').delete(data)
      await fine(t)
    },
    async putImpostazioni(i) {
      const t = await tx(['meta'], 'readwrite')
      t.objectStore('meta').put(i, 'impostazioni')
      await fine(t)
    },
    async replaceAll(d) {
      const t = await tx(['movimenti', 'note', 'meta'], 'readwrite')
      try {
        t.objectStore('movimenti').clear()
        t.objectStore('note').clear()
        d.movimenti.forEach((m) => t.objectStore('movimenti').put(m))
        Object.entries(d.note).forEach(([k, v]) => t.objectStore('note').put(v, k))
        t.objectStore('meta').put(d.impostazioni, 'impostazioni')
      } catch (e) {
        t.abort() // niente commit a metà: i vecchi dati restano
        throw e
      }
      await fine(t)
    },
  }
}
