// Icone 24×24 disegnate a tratto: prendono il colore del testo e sono sempre decorative (il nome lo dà il pulsante).
const TRACCIATI = {
  oggi: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2.5v1.8M12 19.7v1.8M2.5 12h1.8M19.7 12h1.8M5.3 5.3l1.2 1.2M17.5 17.5l1.2 1.2M18.7 5.3l-1.2 1.2M6.5 17.5l-1.2 1.2',
  calendario: 'M6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5zM4 10h16M8.5 3v4M15.5 3v4',
  movimenti: 'M6 3.5h12v17l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6zM9.5 8.5h5M9.5 12.5h5',
  analisi: 'M5 12.5h2.5V20H5zM10.8 4h2.5v16h-2.5zM16.5 9H19v11h-2.5z',
  impostazioni:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  piu: 'M12 5v14M5 12h14',
  chiudi: 'M6 6l12 12M18 6L6 18',
  sinistra: 'M15 5l-7 7 7 7',
  destra: 'M9 5l7 7-7 7',
  giu: 'M5 9l7 7 7-7',
  cerca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  filtri: 'M4 6h16M7 12h10M10 18h4',
  invia: 'M12 19.5V5M5.5 11.5L12 5l6.5 6.5',
  lampo: 'M13 3L5 13.5h6L10 21l8.5-10.5h-6z',
  matita: 'M4 20l1-4.6L16.2 4.2a1.9 1.9 0 0 1 2.7 0l.9.9a1.9 1.9 0 0 1 0 2.7L8.6 19zM14 6.4l3.6 3.6',
  scambio: 'M20 8H5M8.5 4.5L5 8l3.5 3.5M4 16h15M15.5 12.5L19 16l-3.5 3.5',
  microfono: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6',
  // Impostazioni
  obiettivo: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01',
  carta: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5zM3 10h18M6.5 14.5h4',
  contanti: 'M4 6.5h16A1.5 1.5 0 0 1 21.5 8v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V8A1.5 1.5 0 0 1 4 6.5zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM5.8 12h.01M18.2 12h.01',
  // categorie predefinite (vedi categorie-stile.ts)
  caffe: 'M4.5 9.5h12V14a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM16.5 10.5h1.2a2.6 2.6 0 0 1 0 5.2h-1.5M8.5 3.5c-.9 1.1.9 1.9 0 3M12.5 3.5c-.9 1.1.9 1.9 0 3',
  drink: 'M4.5 5h15L12 13zM12 13v7M8 20h8M7.3 8h9.4M14.5 5l2-3',
  benzina: 'M5 20V6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14M3.5 20h12M5 10.5h9M14 13h1.2a1.5 1.5 0 0 1 1.5 1.5v2a1.6 1.6 0 0 0 3.2 0V9.2L16.8 6',
  treno: 'M8 3.5h8a3 3 0 0 1 3 3v7.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6.5a3 3 0 0 1 3-3zM5 10.5h14M12 3.5v7M8.7 13.8h.01M15.3 13.8h.01M8.5 17l-2 3.5M15.5 17l2 3.5',
  moto: 'M5.5 13.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5zM18.5 13.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5zM18.5 16.8L15 6.5h-2.5M3.5 10.5h5.2c1 0 1.3 1 2.3 1h5.7M6.5 10.5l2.2 6.3h5.1l2.2-5.3M17.2 8.5h2.3v2.3',
  regalo: 'M4 8.5h16v4H4zM5.5 12.5V20h13v-7.5M12 8.5V20M12 8.5C9 8.5 7 7.6 7 5.9A2.1 2.1 0 0 1 9.1 3.8C11 3.8 12 6 12 8.5zM12 8.5c3 0 5-.9 5-2.6a2.1 2.1 0 0 0-2.1-2.1C13 3.8 12 6 12 8.5z',
  montagna: 'M2.5 19.5L9.5 7l4 7 2-3 6 8.5zM7 11.5l2.5 1.8 2.3-1.8M18 4a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 0 0 18 4z',
  borsa: 'M6.2 8h11.6a1 1 0 0 1 1 .9l1 9.9a1.1 1.1 0 0 1-1.1 1.2H5.3a1.1 1.1 0 0 1-1.1-1.2l1-9.9a1 1 0 0 1 1-.9zM8.5 11V7a3.5 3.5 0 0 1 7 0v4',
  forbici: 'M6 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 8.5L20 17.5M8 15.5L20 6.5',
  valigetta: 'M5.5 7.5h13A1.5 1.5 0 0 1 20 9v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V9a1.5 1.5 0 0 1 1.5-1.5zM8.5 7.5V6A1.5 1.5 0 0 1 10 4.5h4A1.5 1.5 0 0 1 15.5 6v1.5M4 12.5h16M12 11.5v2.5',
  etichetta: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h5.6a2 2 0 0 1 1.4.6l6.9 6.9a2 2 0 0 1 0 2.8l-5.1 5.1a2 2 0 0 1-2.8 0l-6.9-6.9a2 2 0 0 1-.6-1.4zM8.5 8.5h.01',
}
export type NomeIcona = keyof typeof TRACCIATI

// versione piena delle voci di navigazione (voce attiva); i dettagli interni restano bucati
const PIENI: Partial<Record<NomeIcona, string>> = {
  calendario: 'M4 11h16v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM6.5 5h11A2.5 2.5 0 0 1 20 7.5H4A2.5 2.5 0 0 1 6.5 5zM8.5 3v2M15.5 3v2',
  movimenti: 'M6 3.5h12v17l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6zM9 7.5v1.8h6V7.5zM9 11.7v1.8h6v-1.8z',
}

export function Icona({ nome, dim = 24, piena }: { nome: NomeIcona; dim?: number; piena?: boolean }) {
  return (
    <svg className="ico" width={dim} height={dim} viewBox="0 0 24 24" fill={piena ? 'currentColor' : 'none'} fillRule="evenodd" stroke="currentColor" strokeWidth={piena ? 1.5 : 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={(piena && PIENI[nome]) || TRACCIATI[nome]} />
    </svg>
  )
}

/** Marchio: la ciambella con lo spicchio staccato di public/icon.svg; i colori del toast la invertono in scuro. */
export const Marchio = () => (
  <svg width="34" height="34" viewBox="0 0 512 512" aria-hidden="true">
    <rect width="512" height="512" rx="116" fill="var(--toast)" />
    <path d="M229.6 135.9A123 123 0 1 0 376.1 282.4" fill="none" stroke="var(--toast-t)" strokeWidth="66" />
    <path d="M282 108A144 144 0 0 1 404 230L282 230Z" fill="var(--toast-a)" stroke="var(--toast-a)" strokeWidth="14" strokeLinejoin="round" />
  </svg>
)

/** Portafoglio con due monete, per gli stati vuoti. */
export const Portafoglio = () => (
  <svg width="132" height="104" viewBox="0 0 132 104" fill="none" stroke="var(--p)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="82" cy="23" r="15" fill="var(--card)" /><path d="M87 17.5a7 7 0 1 0 0 11M76.5 21.5h7M76.5 25h6" strokeWidth="2" />
    <circle cx="50" cy="31" r="11" fill="var(--p-soft)" /><path d="M50 26.5v9" strokeWidth="2" />
    <path d="M26 42h76a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H30a10 10 0 0 1-10-10V44" fill="var(--p-soft)" /><path d="M26 42a6 6 0 0 1 0-12h6" />
    <path d="M110 60H92a9 9 0 0 0 0 18h18" fill="var(--card)" /><path d="M93 69h.01" strokeWidth="4.5" />
    <path d="M12 20v6M9 23h6M116 28v5M113.5 30.5h5" strokeWidth="2" opacity=".6" />
  </svg>
)
