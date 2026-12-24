import type { Storage } from './storage'
import { sincronizza, type Remoto } from './sync'
import type { Dati } from './types'

export interface StatoCloud {
  inCorso: boolean
  ultima?: Date
  errore?: string
}

/** Lo stesso `Storage` di prima: scrive sul dispositivo (funziona offline) e poco dopo allinea il cloud. */
export function cloudStorage(locale: Storage, remoto: Remoto, { prima, cambiati, attesa = 2000 }: { prima(d: Dati): void; cambiati(): void; attesa?: number }) {
  let stato: StatoCloud = { inCorso: false }
  const ascoltatori = new Set<() => void>()
  const segna = (s: StatoCloud) => ((stato = s), ascoltatori.forEach((f) => f()))

  let coda: Promise<unknown> = Promise.resolve()
  const giro = async () => {
    segna({ ...stato, inCorso: true })
    try {
      const esegui = () => sincronizza(locale, remoto, prima)
      // una sola sincronizzazione alla volta anche fra più schede
      const r = await (globalThis.navigator?.locks ? navigator.locks.request('spese:sync', esegui) : esegui())
      if (r?.cambiati) cambiati()
      segna({ inCorso: false, ultima: r ? new Date() : undefined })
    } catch (e) {
      segna({ inCorso: false, ultima: stato.ultima, errore: e instanceof Error ? e.message : String(e) })
    }
  }
  const sync = () => (coda = coda.then(giro))

  let timer: ReturnType<typeof setTimeout> | undefined
  const poi = <T>(p: Promise<T>) => p.then((r) => (clearTimeout(timer), (timer = setTimeout(sync, attesa)), r))

  const storage: Storage = {
    ...locale,
    putMovimento: (m) => poi(locale.putMovimento(m)),
    deleteMovimento: (id) => poi(locale.deleteMovimento(id)),
    putNota: (data, testo, base) => poi(locale.putNota(data, testo, base)),
    putImpostazioni: (i) => poi(locale.putImpostazioni(i)),
    replaceAll: (d) => poi(locale.replaceAll(d)),
    trasforma: (fn) => poi(locale.trasforma(fn)),
  }
  return {
    storage,
    sync,
    stato: () => stato,
    ascolta: (f: () => void) => (ascoltatori.add(f), () => void ascoltatori.delete(f)),
  }
}
