let n = 0
/** Id ordinabili per tempo di creazione: IndexedDB restituisce i movimenti nell'ordine d'inserimento. */
export const uid = () =>
  `${Date.now().toString(36).padStart(9, '0')}-${(n++ % 1296).toString(36).padStart(2, '0')}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`
