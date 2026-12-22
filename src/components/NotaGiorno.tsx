import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'

// Testi il cui salvataggio è fallito: restano qui anche cambiando giorno o sezione, e si riprovano
const nonSalvate = new Map<string, string>()

/** Va usata con key={giorno}: ogni giorno ha il suo testo. */
export function NotaGiorno({ giorno }: { giorno: string }) {
  const { dati, nota } = useStore()
  const [t, setT] = useState(() => nonSalvate.get(giorno) ?? dati.note[giorno] ?? '')
  const [riprova, setRiprova] = useState(0)
  const ultima = useRef({ t, salvata: dati.note[giorno] ?? '', nota })
  ultima.current = { t, salvata: ultima.current.salvata, nota }
  // salva dopo mezzo secondo senza scrivere, e subito se l'app va in background o il giorno cambia
  const salva = async () => {
    const { t, salvata, nota } = ultima.current
    const n = t.trim()
    if (n === salvata) return
    ultima.current.salvata = n
    if (await nota(giorno, n)) {
      if (nonSalvate.get(giorno) === n) nonSalvate.delete(giorno)
    } else if (ultima.current.salvata === n) {
      // fallito, e nel frattempo non è partito un salvataggio più recente: torna "da salvare"
      ultima.current.salvata = salvata
      nonSalvate.set(giorno, n)
      setRiprova((x) => x + 1)
    }
  }
  useEffect(() => {
    const id = setTimeout(salva, 500)
    return () => clearTimeout(id)
  }, [t])
  useEffect(() => {
    if (!riprova) return
    const id = setTimeout(salva, 5000)
    return () => clearTimeout(id)
  }, [riprova])
  useEffect(() => {
    const nascosta = () => document.visibilityState === 'hidden' && salva()
    document.addEventListener('visibilitychange', nascosta)
    window.addEventListener('pagehide', salva)
    return () => (document.removeEventListener('visibilitychange', nascosta), window.removeEventListener('pagehide', salva), void salva())
  }, [])
  return (
    <label className="card oggi-nota">Nota del giorno
      <textarea rows={1} value={t} onChange={(e) => setT(e.target.value)} onBlur={salva} placeholder="Cosa hai fatto, a grandi linee…" />
    </label>
  )
}
