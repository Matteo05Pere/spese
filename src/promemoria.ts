import { dataValida, giorniTra, oggi as dataOggi } from './date'
import type { Dati } from './types'

// in localStorage e non nei dati: riguarda questo dispositivo, non deve finire nel backup
const CHIAVE = 'spese:ultimoBackup'

/** Data (YYYY-MM-DD) dell'ultimo backup JSON fatto da questo dispositivo, null se mai. */
export function ultimoBackup(): string | null {
  try {
    const s = localStorage.getItem(CHIAVE)
    return dataValida(s) ? s : null
  } catch {
    return null // localStorage bloccato dal browser
  }
}

/** Dai componenti usare backupFatto() di useStore, che aggiorna anche il puntino sull'ingranaggio. */
export function segnaBackupFatto(oggi = dataOggi()) {
  try {
    localStorage.setItem(CHIAVE, oggi)
  } catch {
    // localStorage bloccato: il promemoria resta, il backup è comunque scaricato
  }
}

/** true con almeno 20 movimenti e l'ultimo backup mancante o più vecchio di 30 giorni. */
export function serveBackup(dati: Dati, oggi = dataOggi()): boolean {
  if (dati.movimenti.length < 20) return false
  const u = ultimoBackup()
  return !u || giorniTra(u, oggi) - 1 > 30
}
