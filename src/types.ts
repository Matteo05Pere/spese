export type Tipo = 'entrata' | 'uscita' | 'investimento' | 'da_dare' | 'da_avere'
export const TIPI: Tipo[] = ['uscita', 'entrata', 'investimento', 'da_dare', 'da_avere']
export const TIPO_LABEL: Record<Tipo, string> = {
  uscita: 'Uscita',
  entrata: 'Entrata',
  investimento: 'Investimento',
  da_dare: 'Da dare',
  da_avere: 'Da avere',
}

export interface Movimento {
  id: string
  data: string // YYYY-MM-DD
  importo: number // centesimi, > 0
  tipo: Tipo
  metodo: string
  categoria: string
  nota: string
  chiuso?: boolean // solo per "da dare": saldato, non conta più nel totale
  lavoro?: Lavoro
}

/** Dati in più di un guadagno. `paga` in centesimi all'ora; `dal`/`al` = periodo lavorato (YYYY-MM-DD). */
export interface Lavoro {
  nome?: string
  ore?: number
  paga?: number
  dal?: string
  al?: string
}

export interface Categoria {
  nome: string
  parole: string[] // parole chiave per l'inserimento rapido
}

export interface Impostazioni {
  metodi: string[]
  categorie: Categoria[]
  budget?: Budget
}

/** Limiti di spesa in centesimi al mese, uguali per tutti i mesi. Assente = nessun budget. */
export interface Budget {
  totale?: number
  perCategoria?: Record<string, number> // nome categoria -> limite
}

export interface Dati {
  movimenti: Movimento[]
  note: Record<string, string> // data -> nota del giorno
  impostazioni: Impostazioni
}

export const IMPOSTAZIONI_DEFAULT: Impostazioni = {
  metodi: ['Contanti', 'Carta'],
  categorie: [
    { nome: 'Caffè/cibo fuori', parole: ['caffè', 'caffe', 'colazione', 'pranzo', 'cena', 'pizza', 'panino', 'mc', 'gelato', 'sushi', 'kebab'] },
    { nome: 'Uscite/bere', parole: ['birra', 'drink', 'spritz', 'gin', 'bere', 'aperitivo', 'bowling', 'cinema', 'discoteca', 'coca'] },
    { nome: 'Benzina', parole: ['benzina', 'carburante'] },
    { nome: 'Trasporti', parole: ['treno', 'bus', 'pulman', 'pullman', 'autobus', 'biglietto', 'parcheggio', 'pedaggio'] },
    { nome: 'Moto/auto', parole: ['assicurazione', 'bollo', 'revisione', 'moto', 'gomme', 'officina'] },
    { nome: 'Regali', parole: ['regalo', 'regali'] },
    { nome: 'Viaggi/sci', parole: ['sci', 'vacanza', 'viaggio', 'hotel', 'skipass'] },
    { nome: 'Shopping', parole: ['scarpe', 'vestiti', 'telefono', 'cuffie', 'orologio', 'shopping'] },
    { nome: 'Cura personale', parole: ['capelli', 'barbiere', 'parrucchiere', 'dentifricio', 'occhiali'] },
    { nome: 'Lavoro', parole: ['lavoro', 'stipendio', 'paga'] },
    { nome: 'Altro', parole: [] },
  ],
}
