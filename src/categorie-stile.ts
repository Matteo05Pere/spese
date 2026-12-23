import type { CSSProperties } from 'react'
import { norm } from './calc'
import type { NomeIcona } from './components/Icone'

export interface StileCategoria {
  emoji: string // solo dentro un testo; altrove <IconaCategoria>
  icona?: NomeIcona // disegno delle categorie predefinite; per le altre si mostra l'iniziale
  chiaro: string // colore nel tema chiaro (≥ 4,5:1 sulla scheda e sulla propria tinta)
  scuro: string // colore nel tema scuro
}

// Dieci tinte OKLCH con la stessa luminosità (chiaro 0,50, scuro 0,80) e croma 0,13 / 0,11, ridotta dove lo schermo non ci arriva. "Altro" è grigio.
const DEFAULT: [string, string, NomeIcona, string, string][] = [
  ['Caffè/cibo fuori', '☕', 'caffe', '#9c470d', '#f8a87e'],
  ['Uscite/bere', '🍻', 'drink', '#6f4fa1', '#c8aefa'],
  ['Benzina', '⛽', 'benzina', '#805c03', '#e1b767'],
  ['Trasporti', '🚆', 'treno', '#006c97', '#71c9fa'],
  ['Moto/auto', '🏍️', 'moto', '#06717a', '#56d2df'],
  ['Regali', '🎁', 'regalo', '#9d3d59', '#fa9fb4'],
  ['Viaggi/sci', '⛷️', 'montagna', '#445dad', '#a2bcff'],
  ['Shopping', '🛍️', 'borsa', '#8f4280', '#eaa3da'],
  ['Cura personale', '✂️', 'forbici', '#5b6c02', '#b4c875'],
  ['Lavoro', '💼', 'valigetta', '#05773b', '#86d29b'],
  ['Altro', '🏷️', 'etichetta', '#5b6360', '#b3bdb9'],
]
const TABELLA = new Map(DEFAULT.map(([nome, emoji, icona, chiaro, scuro]): [string, StileCategoria] => [norm(nome), { emoji, icona, chiaro, scuro }]))
const EMOJI = ['📦', '🧾', '📌', '🧩', '💡', '🎯', '⭐', '🔖', '🪙', '🎈']

/** Emoji e colori di una categoria. Per quelle create dall'utente dipendono solo dal nome: sempre gli stessi. */
export function stileCategoria(nome: string): StileCategoria {
  const n = norm(nome.trim())
  const noto = TABELLA.get(n)
  if (noto) return noto
  let h = 0
  for (const c of n) h = (h * 31 + c.codePointAt(0)!) >>> 0
  const [, , , chiaro, scuro] = DEFAULT[h % DEFAULT.length]
  return { emoji: EMOJI[Math.floor(h / DEFAULT.length) % EMOJI.length], chiaro, scuro }
}

/** Prima lettera o cifra del nome, maiuscola; se non ce ne sono, il primo simbolo (per esempio un'emoji). */
export const inizialeCategoria = (nome: string) => (/[\p{L}\p{N}]/u.exec(nome)?.[0] ?? [...nome.trim()][0] ?? '?').toUpperCase()

/** Da mettere in `style` insieme alla classe `colore-cat`: il CSS espone `var(--c)` (testo e tratto) e `var(--tinta)` (sfondo) già giusti per il tema. */
export const coloreCategoria = (nome: string) => {
  const { chiaro, scuro } = stileCategoria(nome)
  return { '--c-chiaro': chiaro, '--c-scuro': scuro } as CSSProperties
}
