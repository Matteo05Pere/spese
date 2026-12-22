import type { Movimento } from './types'

/** Dal più recente: per data e, nello stesso giorno, per id (= ordine di inserimento). Così l'annullamento rimette la riga al suo posto. */
export const ordina = (movs: Movimento[]) =>
  [...movs].sort((a, b) => (a.data === b.data ? (a.id < b.id ? 1 : -1) : a.data < b.data ? 1 : -1))
