import { totali } from '../calc'
import { Heatmap } from '../components/Heatmap'
import { Icona } from '../components/Icone'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { Segmenti } from '../components/Segmenti'
import { fmtData, MESI } from '../date'
import { useStato } from '../stato'
import { useStore } from '../store'
import { AnnoVista } from './AnnoVista'

const VISTE = [['mese', 'Mese'], ['anno', 'Anno']] as const

export function Calendario() {
  const { vista, setVista } = useStato()
  return (
    <>
      <Segmenti etichetta="Vista" valori={VISTE} valore={vista} onCambia={setVista} />
      {vista === 'mese' ? <MeseVista /> : <AnnoVista />}
    </>
  )
}

function MeseVista() {
  const { dati } = useStore()
  const { mese, setMese, setGiorno, vai } = useStato()
  const [y, m] = mese.split('-').map(Number)
  const sposta = (n: number) => setMese(fmtData(new Date(y, m - 1 + n, 1)).slice(0, 7))
  const movs = dati.movimenti.filter((x) => x.data.startsWith(mese))
  return (
    <>
      <div className="frecce">
        <button className="icona" aria-label="Mese precedente" onClick={() => sposta(-1)}><Icona nome="sinistra" /></button>
        <h2>{MESI[m - 1]} {y}</h2>
        <button className="icona" aria-label="Mese successivo" onClick={() => sposta(1)}><Icona nome="destra" /></button>
      </div>
      <RiquadroTotali t={totali(movs)} />
      <Heatmap mese={mese} movs={movs} onGiorno={(g) => (setGiorno(g), vai('Oggi'))} />
    </>
  )
}
