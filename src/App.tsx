import { useEffect, useRef } from 'react'
import { FoglioMovimento } from './components/FoglioMovimento'
import { Icona, Marchio, type NomeIcona } from './components/Icone'
import { oggi } from './date'
import { fuocoTitolo } from './fuoco'
import { saluto } from './oggi'
import { serveBackup } from './promemoria'
import { Analisi } from './screens/Analisi'
import { Calendario } from './screens/Calendario'
import { Impostazioni } from './screens/Impostazioni'
import { Movimenti } from './screens/Movimenti'
import { FrecceGiorno, Oggi } from './screens/Oggi'
import { useStato, type Sezione } from './stato'
import { useStore } from './store'

const SCHERMATE: Record<Sezione, () => React.ReactNode> = { Oggi, Calendario, Movimenti, Analisi, Impostazioni }
const VOCI: [Sezione, NomeIcona][] = [['Oggi', 'oggi'], ['Calendario', 'calendario'], ['Movimenti', 'movimenti'], ['Analisi', 'analisi']]

export default function App() {
  const { errore, dati } = useStore()
  const { sezione, vista, vai, giorno, setGiorno, foglio, apriFoglio, chiudiFoglio } = useStato()
  const Schermata = SCHERMATE[sezione]
  const titolo = sezione === 'Oggi' && giorno !== oggi() ? 'Giorno' : sezione

  useEffect(() => { window.scrollTo(0, 0) }, [sezione, vista])
  const precedente = useRef(sezione)
  useEffect(() => {
    if (precedente.current !== sezione) fuocoTitolo() // non al primo avvio
    precedente.current = sezione
  }, [sezione])
  useEffect(() => { document.title = `${titolo} · Spese` }, [titolo])
  const vistaPrima = useRef(vista)
  useEffect(() => {
    // da Anno a mese e ritorno: solo se l'elemento con il focus è sparito, non quando si usa l'interruttore
    if (vistaPrima.current !== vista && document.activeElement === document.body) fuocoTitolo()
    vistaPrima.current = vista
  }, [vista])

  // "Oggi" riporta sempre alla data di oggi; la voce già attiva torna in cima
  const tocca = (s: Sezione) => {
    if (s === 'Oggi') setGiorno(oggi())
    if (s !== sezione) return vai(s)
    window.scrollTo(0, 0)
  }
  return (
    <div className="app">
      <main>
        <Testata titolo={titolo} notifica={serveBackup(dati)} attiva={sezione === 'Impostazioni'} onImpostazioni={() => vai('Impostazioni')}
          saluto={sezione === 'Oggi' ? saluto(giorno, oggi(), new Date().getHours()) : undefined} />
        {errore && <p className="err err-app" role="alert">{errore}</p>}
        <Schermata />
      </main>
      <button className="fab btn-principale" aria-label="Nuovo movimento" onClick={() => apriFoglio()}><Icona nome="piu" dim={28} /><span>Nuovo</span></button>
      <nav className="barra" aria-label="Sezioni">
        <p className="marchio" aria-hidden="true"><Marchio />Spese</p>
        {VOCI.map(([s, icona]) => (
          <button key={s} aria-current={s === sezione ? 'page' : undefined} onClick={() => tocca(s)}><Icona nome={icona} dim={26} piena={s === sezione} /><span>{s}</span></button>
        ))}
      </nav>
      <FoglioMovimento aperto={!!foglio} iniziale={foglio ?? {}} onClose={chiudiFoglio} />
    </div>
  )
}

/** In Oggi il titolo grande è la data, disegnata dalla schermata: qui restano il saluto e le frecce del giorno. */
function Testata({ titolo, saluto, notifica, attiva, onImpostazioni }: { titolo: string; saluto?: string; notifica: boolean; attiva: boolean; onImpostazioni: () => void }) {
  return (
    <header className="testata">
      <h1 tabIndex={-1} className={saluto && 'saluto'}>{saluto ?? titolo}</h1>
      {saluto && <FrecceGiorno />}
      <button className="icona" aria-label={notifica ? 'Impostazioni, backup da fare' : 'Impostazioni'} aria-current={attiva ? 'page' : undefined} onClick={onImpostazioni}>
        <Icona nome="impostazioni" />
        {notifica && <span className="punto" />}
      </button>
    </header>
  )
}
