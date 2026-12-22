import { useEffect, useRef, useState } from 'react'
import { Impostazioni } from './Impostazioni'
import { oggi } from './date'
import { useStore } from './store'
import { Anno, Calendario, Elenco, Giorno, Grafici } from './views'

const TAB = ['Giorno', 'Mese', 'Elenco', 'Anno', 'Analisi', 'Impostazioni'] as const
type Tab = (typeof TAB)[number]

export default function App() {
  const { errore } = useStore()
  const [tab, setTab] = useState<Tab>('Giorno')
  const [giorno, setGiorno] = useState(oggi())
  const [mese, setMese] = useState(oggi().slice(0, 7))
  const [anno, setAnno] = useState(new Date().getFullYear())
  // PWA lasciata aperta oltre mezzanotte: al ritorno in primo piano "oggi" si aggiorna
  const ieri = useRef(oggi())
  useEffect(() => {
    const aggiorna = () => {
      const o = oggi(), v = ieri.current
      if (o === v) return
      ieri.current = o
      setGiorno((g) => (g === v ? o : g))
      setMese((m) => (m === v.slice(0, 7) ? o.slice(0, 7) : m))
      setAnno((a) => (a === +v.slice(0, 4) ? +o.slice(0, 4) : a))
    }
    document.addEventListener('visibilitychange', aggiorna)
    window.addEventListener('focus', aggiorna)
    return () => (document.removeEventListener('visibilitychange', aggiorna), window.removeEventListener('focus', aggiorna))
  }, [])
  return (
    <div className="app">
      <main>
        {errore && <p className="err" role="alert">{errore}</p>}
        {tab === 'Giorno' && <Giorno giorno={giorno} setGiorno={setGiorno} />}
        {tab === 'Mese' && <Calendario mese={mese} setMese={setMese} apri={(g) => (setGiorno(g), setTab('Giorno'))} />}
        {tab === 'Elenco' && <Elenco apri={(g) => (setGiorno(g), setTab('Giorno'))} />}
        {tab === 'Anno' && <Anno anno={anno} setAnno={setAnno} apriMese={(m) => (setMese(m), setTab('Mese'))} />}
        {tab === 'Analisi' && <Grafici mese={mese} />}
        {tab === 'Impostazioni' && <Impostazioni />}
      </main>
      <nav aria-label="Sezioni">
        {TAB.map((t) => (
          <button key={t} aria-current={t === tab} className={t === tab ? 'attivo' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
    </div>
  )
}
