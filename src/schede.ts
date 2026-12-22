import type { Rinomina } from './budget'

/** Avviso alle altre schede (o all'app installata): i dati nel DB sono cambiati, eventualmente per una rinomina. */
export interface AvvisoSchede { rinomina?: Rinomina }

const NOME = 'spese:dati'

/** Apre il canale fra le schede. BroadcastChannel non arriva a chi scrive, e nemmeno l'evento `storage` usato dove manca. */
export function apriCanale(ricevi: (a: AvvisoSchede) => void): { invia(a: AvvisoSchede): void; chiudi(): void } {
  if (typeof BroadcastChannel !== 'undefined') {
    const c = new BroadcastChannel(NOME)
    c.onmessage = (e) => ricevi(e.data)
    return { invia: (a) => c.postMessage(a), chiudi: () => c.close() }
  }
  const ascolta = (e: StorageEvent) => e.key === NOME && e.newValue && ricevi(JSON.parse(e.newValue).avviso)
  window.addEventListener('storage', ascolta)
  return {
    invia: (avviso) => {
      try {
        localStorage.setItem(NOME, JSON.stringify({ avviso, n: Math.random() })) // valore sempre diverso, altrimenti l'evento non parte
      } catch {
        // localStorage bloccato: le altre schede si aggiornano ricaricandole
      }
    },
    chiudi: () => window.removeEventListener('storage', ascolta),
  }
}
