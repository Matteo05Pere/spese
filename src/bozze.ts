import { dataValida } from './date'

const PREFISSO = 'spese:bozzaNota:'
/** Nota scritta ma non ancora nel DB. `base` = il testo salvato da cui si è partiti. */
export interface BozzaNota { testo: string; base: string }

// copia in memoria: vale anche con localStorage bloccato o pieno
const memoria = new Map<string, BozzaNota>()

/** Sincrona: resta anche se la pagina si chiude prima che IndexedDB abbia finito. null = toglie la bozza. */
export function scriviBozza(giorno: string, b: BozzaNota | null) {
  if (b) memoria.set(giorno, b)
  else memoria.delete(giorno)
  try {
    if (b) localStorage.setItem(PREFISSO + giorno, JSON.stringify(b))
    else localStorage.removeItem(PREFISSO + giorno)
  } catch {
    // resta la copia in memoria
  }
}

export function leggiBozza(giorno: string): BozzaNota | null {
  const m = memoria.get(giorno)
  if (m) return m
  try {
    const b = JSON.parse(localStorage.getItem(PREFISSO + giorno) ?? 'null')
    return typeof b?.testo === 'string' && typeof b.base === 'string' ? { testo: b.testo, base: b.base } : null
  } catch {
    return null
  }
}

/** I giorni con una bozza rimasta. */
export function giorniConBozza(): string[] {
  const giorni = new Set(memoria.keys())
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      if (k.startsWith(PREFISSO) && dataValida(k.slice(PREFISSO.length))) giorni.add(k.slice(PREFISSO.length))
    }
  } catch {
    // localStorage bloccato
  }
  return [...giorni]
}
