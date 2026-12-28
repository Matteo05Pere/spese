import { useEffect, useRef, useState } from 'react'
import { Icona } from './Icone'
import { useToast } from './Toast'

// l'API non è nei tipi di TypeScript: basta la parte che si usa
interface Ascolto {
  lang: string
  interimResults: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
  start(): void
  abort(): void
  stop(): void
}
const finestra = globalThis as { SpeechRecognition?: new () => Ascolto; webkitSpeechRecognition?: new () => Ascolto }

const ERRORI: Record<string, string> = {
  'not-allowed': 'Microfono non consentito: attivalo nei permessi del browser',
  'service-not-allowed': 'Dettatura non disponibile qui: usa il microfono della tastiera',
  network: 'Per dettare serve la connessione',
  'no-speech': 'Non ho sentito niente',
}

/** Pulsante per dettare in italiano. Non compare dove il browser non sa ascoltare (resta il microfono della tastiera). */
export function Microfono({ onTesto, onParziale }: { onTesto: (t: string) => void; onParziale: (t: string | null) => void }) {
  const Riconoscitore = finestra.SpeechRecognition ?? finestra.webkitSpeechRecognition
  const [ascolta, setAscolta] = useState(false)
  const attuale = useRef<Ascolto | null>(null)
  const arrivo = useRef(onTesto)
  arrivo.current = onTesto
  const { mostra } = useToast()
  // cambiando giorno o sezione non deve scrivere sul giorno sbagliato
  useEffect(() => () => {
    const r = attuale.current
    if (!r) return
    r.onresult = r.onend = () => {}
    r.abort()
  }, [])
  if (!Riconoscitore) return null

  const tocca = () => {
    const prima = attuale.current
    if (prima) {
      // su iPhone a volte non arriva più nessun evento: il secondo tocco libera comunque il pulsante
      attuale.current = null
      setAscolta(false)
      onParziale(null)
      return prima.stop()
    }
    const r = new Riconoscitore()
    r.lang = 'it-IT'
    r.interimResults = true // le parole si vedono mentre si parla
    let testo = ''
    let fatto = false // il testo si consegna una volta sola (Android a volte ripete il risultato)
    let attesa = 0
    const consegna = () => {
      clearTimeout(attesa)
      if (fatto || !testo) return
      fatto = true
      onParziale(null)
      arrivo.current(testo)
    }
    r.onresult = (e) => {
      if (fatto) return
      const pezzi = Array.from(e.results)
      testo = pezzi.map((x) => x[0].transcript.trim()).join(' ').trim()
      onParziale(testo)
      clearTimeout(attesa)
      // di norma consegna onend; il timer serve dove, dopo il risultato finale, non arriva più nessun evento
      if (pezzi.every((x) => x.isFinal)) attesa = window.setTimeout(consegna, 1500)
    }
    r.onerror = (e) => e.error !== 'aborted' && mostra({ testo: ERRORI[e.error] ?? 'Dettatura non riuscita', durata: 10000 })
    r.onend = () => {
      consegna()
      if (attuale.current !== r) return
      onParziale(null)
      attuale.current = null
      setAscolta(false)
    }
    try {
      r.start()
    } catch {
      return mostra({ testo: 'Dettatura non riuscita' })
    }
    attuale.current = r
    setAscolta(true)
    onParziale('')
  }
  return (
    <button type="button" className="icona microfono" aria-pressed={ascolta} aria-label="Detta la nota e le spese" onClick={tocca}>
      <Icona nome="microfono" dim={22} />
    </button>
  )
}
