import { filtra, totali } from '../calc'
import { Filtri } from '../components/Filtri'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { ordina } from '../ordina'
import { useStato } from '../stato'
import { useStore } from '../store'

export function Movimenti() {
  const { dati } = useStore()
  const { filtro, setFiltro, setGiorno, vai } = useStato()
  const res = ordina(filtra(dati.movimenti, filtro))
  // il taglio cade a fine giornata: i totali dei giorni mostrati restano giusti
  const mostrati = res.length > 300 ? res.filter((m) => m.data >= res[299].data) : res
  return (
    <div className="colonne filtri-lato">
      <div className="lato"><Filtri filtro={filtro} onCambia={setFiltro} /></div>
      <div>
        <RiquadroTotali t={totali(res)} titolo={`${res.length} movimenti`} />
        {mostrati.length < res.length && <p className="vuoto">Mostro i primi {mostrati.length}: restringi i filtri per vedere gli altri.</p>}
        <ListaMovimenti movs={mostrati} gruppi />
        {res.length > 0 && <button className="sec" onClick={() => (setGiorno(res[0].data), vai('Oggi'))}>Apri il giorno più recente</button>}
      </div>
    </div>
  )
}
