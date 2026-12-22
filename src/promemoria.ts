import type { Dati } from './types'

/** true = puntino sull'ingranaggio. Segnaposto: la regola (ultimo backup, numero di movimenti) la scrive l'ondata 2. */
export const serveBackup = (_dati: Dati): boolean => false
