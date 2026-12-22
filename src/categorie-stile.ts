import type { CSSProperties } from 'react'
import { norm } from './calc'

export interface StileCategoria {
  emoji: string
  chiaro: string // colore nel tema chiaro (≥ 4,5:1 sulla scheda)
  scuro: string // colore nel tema scuro
}

const DEFAULT: [string, string, string, string][] = [
  ['Caffè/cibo fuori', '☕', '#b45309', '#f0a75a'],
  ['Uscite/bere', '🍻', '#7c3aed', '#b79cf7'],
  ['Benzina', '⛽', '#475569', '#a9b6c8'],
  ['Trasporti', '🚆', '#1d64c8', '#83b4f5'],
  ['Moto/auto', '🏍️', '#0e7490', '#63c6dc'],
  ['Regali', '🎁', '#be2f74', '#f08fbb'],
  ['Viaggi/sci', '⛷️', '#4553c4', '#9ba8f7'],
  ['Shopping', '🛍️', '#a1348f', '#e294d6'],
  ['Cura personale', '✂️', '#8a5a2b', '#d3a678'],
  ['Lavoro', '💼', '#13713a', '#74cf93'],
  ['Altro', '🏷️', '#52605e', '#a3b3b0'],
]
const TABELLA = new Map(DEFAULT.map(([nome, emoji, chiaro, scuro]) => [norm(nome), { emoji, chiaro, scuro }]))
const EMOJI = ['📦', '🧾', '📌', '🧩', '💡', '🎯', '⭐', '🔖', '🪙', '🎈']

/** Emoji e colori di una categoria. Per quelle create dall'utente dipendono solo dal nome: sempre gli stessi. */
export function stileCategoria(nome: string): StileCategoria {
  const n = norm(nome.trim())
  const noto = TABELLA.get(n)
  if (noto) return noto
  let h = 0
  for (const c of n) h = (h * 31 + c.codePointAt(0)!) >>> 0
  const [, , chiaro, scuro] = DEFAULT[h % DEFAULT.length]
  return { emoji: EMOJI[Math.floor(h / DEFAULT.length) % EMOJI.length], chiaro, scuro }
}

/** Da mettere in `style` insieme alla classe `colore-cat`: il CSS espone `var(--c)` già giusto per il tema. */
export const coloreCategoria = (nome: string) => {
  const { chiaro, scuro } = stileCategoria(nome)
  return { '--c-chiaro': chiaro, '--c-scuro': scuro } as CSSProperties
}
