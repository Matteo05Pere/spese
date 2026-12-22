import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { giorniConBozza, leggiBozza, scriviBozza } from './bozze'
import { nomiDi, seguiRinomine, type Rinomina } from './budget'
import { segnaBackupFatto } from './promemoria'
import { apriCanale, type AvvisoSchede } from './schede'
import type { Storage } from './storage'
import type { Dati, Impostazioni, Movimento } from './types'

export { uid } from './id'

/** Ogni operazione risolve true solo se la scrittura è riuscita: chi chiama chiude il form / mostra il successo solo allora. */
interface Store {
  dati: Dati
  errore: string | null
  /** Se nel frattempo la categoria o il metodo sono stati rinominati (altra scheda, "Annulla") usa il nome nuovo. */
  salva(m: Movimento): Promise<boolean>
  elimina(id: string): Promise<boolean>
  /** `base` = il testo da cui si è partiti. Restituisce il testo salvato (unito, se un'altra scheda l'aveva cambiato), null se fallisce. */
  nota(data: string, testo: string, base: string): Promise<string | null>
  /** Rilegge i dati dal DB: da usare prima di esportare. null se la lettura fallisce. */
  leggiFresco(): Promise<Dati | null>
  /** Rilegge i dati dal DB, applica la modifica e riscrive in una sola transazione. `fn` sincrona e senza effetti su `d`. */
  trasforma(fn: (d: Dati) => Dati, rinomina?: Rinomina): Promise<boolean>
  modImp(fn: (i: Impostazioni) => Impostazioni): Promise<boolean>
  /** Segna la data del backup e ridisegna: il puntino sull'ingranaggio sparisce subito. */
  backupFatto(): void
  /** Le rinomine fatte da quando l'app è aperta, anche in altre schede. Usare useRinomina. */
  rinomine: Rinomina[]
}

const Ctx = createContext<Store>(null as never)
export const useStore = () => useContext(Ctx)

/** Chiama `fn` a ogni rinomina riuscita di una categoria o di un metodo. */
export function useRinomina(fn: (r: Rinomina) => void) {
  const { rinomine } = useStore()
  const viste = useRef(rinomine.length)
  useEffect(() => {
    rinomine.slice(viste.current).forEach(fn)
    viste.current = rinomine.length
  }, [rinomine])
}

/** Le note scritte e non salvate prima della chiusura entrano nel DB: così ci sono anche nel backup. */
async function recuperaBozze(storage: Storage) {
  for (const g of giorniConBozza()) {
    const b = leggiBozza(g)
    if (b) await storage.putNota(g, b.testo.trim(), b.base)
    scriviBozza(g, null)
  }
}

export function StoreProvider({ storage, children }: { storage: Storage; children: ReactNode }) {
  const [dati, setDati] = useState<Dati | null>(null)
  const [rinomine, setRinomine] = useState<Rinomina[]>([])
  const [errore, setErrore] = useState<string | null>(null)
  const canale = useRef<ReturnType<typeof apriCanale>>(null)
  // letti al momento della chiamata: "Annulla" in un toast può scattare dopo una rinomina
  const vivo = useRef({ dati, rinomine })
  vivo.current = { dati, rinomine }

  useEffect(() => {
    // se il recupero fallisce le bozze restano dove sono e le riprende la nota del giorno
    recuperaBozze(storage).catch(() => {}).then(() => storage.load()).then(setDati, (e) => setErrore(`Impossibile leggere i dati: ${e}`))
    const c = (canale.current = apriCanale(({ rinomina }) => {
      storage.load().then((d) => {
        setDati(d)
        if (rinomina) setRinomine((l) => [...l, rinomina])
      }, () => {}) // resta ciò che c'è a schermo; prima di esportare si rilegge comunque
    }))
    return () => c.chiudi()
  }, [storage])
  const avvisa = (a: AvvisoSchede = {}) => canale.current?.invia(a)

  // Prima scrive nello storage, poi aggiorna lo stato: a schermo c'è solo ciò che è salvato.
  const scrivi = <T,>(op: () => Promise<T>, agg: (d: Dati, r: T) => Dati): Promise<{ r: T } | null> =>
    op().then(
      (r) => (avvisa(), setErrore(null), setDati((d) => agg(d!, r)), { r }),
      (e) => (setErrore(`Salvataggio non riuscito: ${e}`), null),
    )
  const trasforma: Store['trasforma'] = async (fn, rinomina) => {
    const ok = await scrivi(() => storage.trasforma(fn), (_, n) => n)
    if (!ok) return false
    if (rinomina) {
      const nomi = nomiDi(ok.r.impostazioni, rinomina.k)
      if (nomi.includes(rinomina.a) && !nomi.includes(rinomina.da)) avvisa({ rinomina }), setRinomine((l) => [...l, rinomina])
    }
    return true
  }

  if (!dati) return <p className="msg">{errore ?? 'Caricamento…'}</p>
  const store: Store = {
    dati,
    errore,
    rinomine,
    salva: async (x) => {
      const m = seguiRinomine(x, vivo.current.dati!, vivo.current.rinomine)
      return !!(await scrivi(() => storage.putMovimento(m), (d) => ({ ...d, movimenti: [...d.movimenti.filter((x) => x.id !== m.id), m] })))
    },
    elimina: async (id) => !!(await scrivi(() => storage.deleteMovimento(id), (d) => ({ ...d, movimenti: d.movimenti.filter((x) => x.id !== id) }))),
    nota: async (data, testo, base) => {
      const ok = await scrivi(() => storage.putNota(data, testo, base), (d, salvata) => {
        const note = { ...d.note }
        if (salvata) note[data] = salvata
        else delete note[data]
        return { ...d, note }
      })
      return ok && ok.r
    },
    leggiFresco: () =>
      storage.load().then(
        (d) => (setDati(d), d),
        (e) => (setErrore(`Impossibile leggere i dati: ${e}`), null),
      ),
    trasforma,
    modImp: (fn) => trasforma((d) => ({ ...d, impostazioni: fn(d.impostazioni) })),
    backupFatto: () => (segnaBackupFatto(), avvisa(), setDati((d) => ({ ...d! }))),
  }
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
