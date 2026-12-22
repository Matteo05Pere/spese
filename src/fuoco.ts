/** Porta il focus sul titolo della sezione (h1): da usare quando l'elemento attivo sparisce, altrimenti Tab riparte dall'inizio. */
export const fuocoTitolo = () => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
