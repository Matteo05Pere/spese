import { useEffect, useRef, useState } from 'react'
import { Icona } from './Icone'
import { useToast } from './Toast'

// l'API non è nei tipi di TypeScript: basta la parte che si usa
interface Ascolto {
  lang: string
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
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
export function Microfono({ onTesto }: { onTesto: (t: string) => void }) {
  const Riconoscitore = finestra.SpeechRecognition ?? finestra.webkitSpeechRecognition
  const [ascolta, setAscolta] = useState(false)
  const attuale = useRef<Ascolto | null>(null)
  const arrivo = useRef(onTesto)
  arrivo.current = onTesto
  const { mostra } = useToast()
  // cambiando giorno o sezione non deve scrivere sul giorno sbagliato
  useEffect(() => () => attuale.current?.abort(), [])
  if (!Riconoscitore) return null

  const tocca = () => {
    const prima = attuale.current
    if (prima) {
      // su iPhone a volte non arriva più nessun evento: il secondo tocco libera comunque il pulsante
      attuale.current = null
      setAscolta(false)
      return prima.stop()
    }
    const r = new Riconoscitore()
    r.lang = 'it-IT'
    let fatto = false // Android a volte ripete il risultato: se ne prende uno solo
    r.onresult = (e) => {
      if (fatto) return
      fatto = true
      const testo = Array.from(e.results, (x) => x[0].transcript).join(' ').trim()
      if (testo) arrivo.current(testo)
    }
    r.onerror = (e) => e.error !== 'aborted' && mostra({ testo: ERRORI[e.error] ?? 'Dettatura non riuscita', durata: 10000 })
    r.onend = () => {
      if (attuale.current !== r) return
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
  }
  return (
    <button type="button" className="icona microfono" aria-pressed={ascolta} aria-label="Detta la nota e le spese" onClick={tocca}>
      <Icona nome="microfono" dim={22} />
    </button>
  )
}
