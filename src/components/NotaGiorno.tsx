import { useEffect, useState } from 'react'
import { leggiBozza, scriviBozza } from '../bozze'
import { useStore } from '../store'
import { Icona } from './Icone'
import { useToast } from './Toast'

/** Va usata con key={giorno}: ogni giorno ha il suo testo. */
export function NotaGiorno({ giorno }: { giorno: string }) {
  const { dati, nota } = useStore()
  const { mostra } = useToast()
  const inDb = dati.note[giorno] ?? ''
  const [t, setT] = useState(() => leggiBozza(giorno)?.testo ?? inDb)
  // base = il testo salvato da cui si è partiti: se nel DB ce n'è un altro, l'ha scritto un'altra scheda
  const [u] = useState(() => ({ t, base: leggiBozza(giorno)?.base ?? inDb, inCorso: false, montata: true, nota }))
  u.nota = nota

  const scrivi = (testo: string) => {
    u.t = testo
    setT(testo)
    scriviBozza(giorno, testo.trim() === u.base ? null : { testo, base: u.base })
  }
  // salva dopo mezzo secondo senza scrivere, e subito se l'app va in background o il giorno cambia
  const salva = async () => {
    const n = u.t.trim()
    if (u.inCorso || n === u.base) return
    if (!u.montata && leggiBozza(giorno)?.testo !== u.t) return // superata da un testo più recente o da un ripristino
    u.inCorso = true
    const salvata = await u.nota(giorno, n, u.base)
    u.inCorso = false
    if (salvata === null) return void setTimeout(salva, 5000) // anche se intanto si è cambiata sezione
    if (u.t.trim() !== n) {
      // si è scritto ancora durante il salvataggio
      u.base = n
      if (u.montata) scriviBozza(giorno, { testo: u.t, base: n })
      return salva()
    }
    u.base = salvata
    if (u.montata || leggiBozza(giorno)?.testo === u.t) scriviBozza(giorno, null)
    if (salvata === n) return
    u.t = salvata
    setT(salvata)
    mostra({ testo: 'Nota cambiata anche in un’altra scheda: ho tenuto entrambi i testi' })
  }
  useEffect(() => {
    const id = setTimeout(salva, 500)
    return () => clearTimeout(id)
  }, [t])
  useEffect(() => {
    // cambiata altrove: si mostra subito, ma solo se qui non si sta scrivendo
    if (u.inCorso || u.t.trim() !== u.base) return
    u.base = inDb
    if (u.t.trim() !== inDb) (u.t = inDb), setT(inDb)
  }, [inDb])
  useEffect(() => {
    u.montata = true
    const nascosta = () => document.visibilityState === 'hidden' && salva()
    document.addEventListener('visibilitychange', nascosta)
    window.addEventListener('pagehide', salva)
    return () => {
      document.removeEventListener('visibilitychange', nascosta)
      window.removeEventListener('pagehide', salva)
      void salva()
      u.montata = false
    }
  }, [])
  return (
    <div className="card oggi-nota">
      <div className="oggi-nota-testa">
        <span className="tondo"><Icona nome="matita" dim={18} /></span>
        <label htmlFor="nota-giorno">Nota del giorno</label>
        {(t.trim() || inDb) && <span>{t.trim() === inDb ? 'Salvata' : 'Salvataggio…'}</span>}
      </div>
      <textarea id="nota-giorno" rows={1} value={t} onChange={(e) => scrivi(e.target.value)} onBlur={salva} placeholder="Cosa hai fatto, a grandi linee…" />
    </div>
  )
}
