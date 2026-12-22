import { totali } from '../calc'
import { Icona } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { NotaGiorno } from '../components/NotaGiorno'
import { Rapido } from '../components/Rapido'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { addGiorni, dataLunga, oggi } from '../date'
import { ordina } from '../ordina'
import { useStato } from '../stato'
import { useStore } from '../store'

export function Oggi() {
  const { dati } = useStore()
  const { giorno, setGiorno } = useStato()
  const movs = ordina(dati.movimenti.filter((m) => m.data === giorno))
  return (
    <>
      <div className="frecce">
        <button className="icona" aria-label="Giorno precedente" onClick={() => setGiorno(addGiorni(giorno, -1))}><Icona nome="sinistra" /></button>
        <input type="date" aria-label="Giorno" value={giorno} onChange={(e) => e.target.value && setGiorno(e.target.value)} />
        <button className="icona" aria-label="Giorno successivo" onClick={() => setGiorno(addGiorni(giorno, 1))}><Icona nome="destra" /></button>
        {giorno !== oggi() && <button className="sec" onClick={() => setGiorno(oggi())}>Oggi</button>}
      </div>
      <h2>{dataLunga(giorno)}</h2>
      <div className="colonne">
        <Rapido base={giorno} />
        <div className="lato">
          <RiquadroTotali t={totali(movs)} />
          <NotaGiorno key={giorno} giorno={giorno} />
        </div>
        <div><ListaMovimenti movs={movs} /></div>
      </div>
    </>
  )
}
