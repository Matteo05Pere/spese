import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { segnaBackupFatto } from './promemoria'
import type { Storage } from './storage'
import type { Dati, Impostazioni, Movimento } from './types'

export { uid } from './id'

/** Ogni operazione risolve true solo se la scrittura è riuscita: chi chiama chiude il form / mostra il successo solo allora. */
interface Store {
  dati: Dati
  errore: string | null
  salva(m: Movimento): Promise<boolean>
  elimina(id: string): Promise<boolean>
  nota(data: string, testo: string): Promise<boolean>
  impostazioni(i: Impostazioni): Promise<boolean>
  sostituisci(d: Dati): Promise<boolean>
  /** Rilegge i dati dal DB, applica la modifica e riscrive: non parte da una copia vecchia (altra scheda aperta). */
  trasforma(fn: (d: Dati) => Dati): Promise<boolean>
  modImp(fn: (i: Impostazioni) => Impostazioni): Promise<boolean>
  /** Segna la data del backup e ridisegna: il puntino sull'ingranaggio sparisce subito. */
  backupFatto(): void
}

const Ctx = createContext<Store>(null as never)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ storage, children }: { storage: Storage; children: ReactNode }) {
  const [dati, setDati] = useState<Dati | null>(null)
  const [errore, setErrore] = useState<string | null>(null)

  useEffect(() => {
    storage.load().then(setDati, (e) => setErrore(`Impossibile leggere i dati: ${e}`))
  }, [storage])

  // Prima scrive nello storage, poi aggiorna lo stato: a schermo c'è solo ciò che è salvato.
  const scrivi = (op: () => Promise<void>, agg: (d: Dati) => Dati) =>
    op().then(
      () => (setErrore(null), setDati((d) => agg(d!)), true),
      (e) => (setErrore(`Salvataggio non riuscito: ${e}`), false),
    )

  if (!dati) return <p className="msg">{errore ?? 'Caricamento…'}</p>
  const store: Store = {
    dati,
    errore,
    salva: (m) => scrivi(() => storage.putMovimento(m), (d) => ({ ...d, movimenti: [...d.movimenti.filter((x) => x.id !== m.id), m] })),
    elimina: (id) => scrivi(() => storage.deleteMovimento(id), (d) => ({ ...d, movimenti: d.movimenti.filter((x) => x.id !== id) })),
    nota: (data, testo) =>
      scrivi(() => storage.putNota(data, testo), (d) => {
        const note = { ...d.note }
        if (testo) note[data] = testo
        else delete note[data]
        return { ...d, note }
      }),
    impostazioni: (i) => scrivi(() => storage.putImpostazioni(i), (d) => ({ ...d, impostazioni: i })),
    sostituisci: (n) => scrivi(() => storage.replaceAll(n), () => n),
    trasforma: async (fn) => {
      try {
        const n = fn(await storage.load())
        await storage.replaceAll(n)
        setErrore(null), setDati(n)
        return true
      } catch (e) {
        setErrore(`Salvataggio non riuscito: ${e}`)
        return false
      }
    },
    modImp: async (fn) => {
      try {
        const fresco = await storage.load()
        const i = fn(fresco.impostazioni)
        await storage.putImpostazioni(i)
        setErrore(null), setDati({ ...fresco, impostazioni: i })
        return true
      } catch (e) {
        setErrore(`Salvataggio non riuscito: ${e}`)
        return false
      }
    },
    backupFatto: () => (segnaBackupFatto(), setDati((d) => ({ ...d! }))),
  }
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
