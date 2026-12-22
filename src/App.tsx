import { useEffect, useRef } from 'react'
import { FoglioMovimento } from './components/FoglioMovimento'
import { Icona, type NomeIcona } from './components/Icone'
import { oggi } from './date'
import { fuocoTitolo } from './fuoco'
import { serveBackup } from './promemoria'
import { Analisi } from './screens/Analisi'
import { Calendario } from './screens/Calendario'
import { Impostazioni } from './screens/Impostazioni'
import { Movimenti } from './screens/Movimenti'
import { Oggi } from './screens/Oggi'
import { useStato, type Sezione } from './stato'
import { useStore } from './store'

const SCHERMATE: Record<Sezione, () => React.ReactNode> = { Oggi, Calendario, Movimenti, Analisi, Impostazioni }
const VOCI: [Sezione, NomeIcona][] = [['Oggi', 'oggi'], ['Calendario', 'calendario'], ['Movimenti', 'movimenti'], ['Analisi', 'analisi']]

export default function App() {
  const { errore, dati } = useStore()
  const { sezione, vista, vai, setGiorno, foglio, apriFoglio, chiudiFoglio } = useStato()
  const Schermata = SCHERMATE[sezione]

  useEffect(() => { window.scrollTo(0, 0) }, [sezione, vista])
  const precedente = useRef(sezione)
  useEffect(() => {
    document.title = `${sezione} · Spese`
    if (precedente.current !== sezione) fuocoTitolo() // non al primo avvio
    precedente.current = sezione
  }, [sezione])
  const vistaPrima = useRef(vista)
  useEffect(() => {
    // da Anno a mese e ritorno: solo se l'elemento con il focus è sparito, non quando si usa l'interruttore
    if (vistaPrima.current !== vista && document.activeElement === document.body) fuocoTitolo()
    vistaPrima.current = vista
  }, [vista])

  // voce già attiva: torna in cima (e, in Oggi, alla data di oggi)
  const tocca = (s: Sezione) => {
    if (s !== sezione) return vai(s)
    window.scrollTo(0, 0)
    if (s === 'Oggi') setGiorno(oggi())
  }
  return (
    <div className="app">
      <main>
        <Testata titolo={sezione} notifica={serveBackup(dati)} attiva={sezione === 'Impostazioni'} onImpostazioni={() => vai('Impostazioni')} />
        {errore && <p className="err err-app" role="alert">{errore}</p>}
        <Schermata />
      </main>
      {sezione !== 'Impostazioni' && <button className="fab" aria-label="Nuovo movimento" onClick={() => apriFoglio()}><Icona nome="piu" dim={28} /></button>}
      <nav className="barra" aria-label="Sezioni">
        {VOCI.map(([s, icona]) => (
          <button key={s} aria-current={s === sezione ? 'page' : undefined} onClick={() => tocca(s)}><Icona nome={icona} /><span>{s}</span></button>
        ))}
      </nav>
      <FoglioMovimento aperto={!!foglio} iniziale={foglio ?? {}} onClose={chiudiFoglio} />
    </div>
  )
}

function Testata({ titolo, notifica, attiva, onImpostazioni }: { titolo: string; notifica: boolean; attiva: boolean; onImpostazioni: () => void }) {
  return (
    <header className="testata">
      <h1 tabIndex={-1}>{titolo}</h1>
      <button className="icona" aria-label={notifica ? 'Impostazioni, backup da fare' : 'Impostazioni'} aria-current={attiva ? 'page' : undefined} onClick={onImpostazioni}>
        <Icona nome="impostazioni" />
        {notifica && <span className="punto" />}
      </button>
    </header>
  )
}
