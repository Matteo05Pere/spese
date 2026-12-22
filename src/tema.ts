export const TEMI = [['auto', 'Automatico'], ['chiaro', 'Chiaro'], ['scuro', 'Scuro']] as const
export type Tema = (typeof TEMI)[number][0]

// in localStorage e non nei dati: riguarda questo dispositivo. La chiave è letta anche dallo script in index.html
const CHIAVE = 'spese:tema'

export function leggiTema(): Tema {
  try {
    const s = localStorage.getItem(CHIAVE)
    return s === 'chiaro' || s === 'scuro' ? s : 'auto'
  } catch {
    return 'auto' // localStorage bloccato dal browser
  }
}

/** I due <meta name="theme-color"> hanno già il colore giusto: con un tema forzato vale sempre solo il suo. */
export const mediaMeta = (meta: 'chiaro' | 'scuro', t: Tema) =>
  t === 'auto' ? `(prefers-color-scheme: ${meta === 'chiaro' ? 'light' : 'dark'})` : t === meta ? 'all' : 'not all'

export function applicaTema(t: Tema) {
  document.documentElement.dataset.tema = t
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m, i) => (m.media = mediaMeta(i ? 'scuro' : 'chiaro', t)))
}

/** Applica il tema e lo ricorda; se il browser blocca localStorage vale fino alla chiusura. */
export function scegliTema(t: Tema) {
  applicaTema(t)
  try {
    localStorage.setItem(CHIAVE, t)
  } catch {
    // resta solo per questa volta
  }
}
