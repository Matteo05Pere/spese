import { flushSync } from 'react-dom'

/** Porta il focus sul titolo della sezione (h1): da usare quando l'elemento attivo sparisce, altrimenti Tab riparte dall'inizio. */
export const fuocoTitolo = () => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })

/** Per i pulsanti "Mostra altri" che spariscono dopo il tocco: applica il cambiamento e porta il focus sul primo elemento nuovo. */
export function fuocoSuNuovo(cambia: () => void, selettore: string, indice: number) {
  flushSync(cambia)
  document.querySelectorAll<HTMLElement>(selettore)[indice]?.focus()
}
