// Icone 24×24 disegnate a tratto: prendono il colore del testo e sono sempre decorative (il nome lo dà il pulsante).
const TRACCIATI = {
  oggi: 'M4 6h16M4 12h10M4 18h7M19 14v6M16 17h6',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2',
  movimenti: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  analisi: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  impostazioni:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  piu: 'M12 5v14M5 12h14',
  chiudi: 'M6 6l12 12M18 6L6 18',
  sinistra: 'M15 5l-7 7 7 7',
  destra: 'M9 5l7 7-7 7',
  giu: 'M5 9l7 7 7-7',
  cerca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  filtri: 'M4 6h16M7 12h10M10 18h4',
}
export type NomeIcona = keyof typeof TRACCIATI

export function Icona({ nome, dim = 24 }: { nome: NomeIcona; dim?: number }) {
  return (
    <svg className="ico" width={dim} height={dim} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACCIATI[nome]} />
    </svg>
  )
}
