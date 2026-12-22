import { useMemo, useRef } from 'react'
import { totali } from '../calc'
import { Icona } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { NotaGiorno } from '../components/NotaGiorno'
import { Rapido } from '../components/Rapido'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { addGiorni, oggi } from '../date'
import { euro, intestazioneGiorno } from '../format'
import { daDareAperti, nomiPeriodi, speseCorrenti } from '../oggi'
import { fuocoTitolo } from '../fuoco'
import { ordina } from '../ordina'
import { useStato } from '../stato'
import { useStore } from '../store'

export function Oggi() {
  const { movimenti } = useStore().dati
  const { giorno, setGiorno, setFiltro, vai } = useStato()
  const o = oggi()
  const selettore = useRef<HTMLInputElement>(null)
  const movs = useMemo(() => ordina(movimenti.filter((m) => m.data === giorno)), [movimenti, giorno])
  const spese = useMemo(() => speseCorrenti(movimenti, giorno), [movimenti, giorno])
  const nomi = nomiPeriodi(giorno, o)
  const t = totali(movs)
  const daDare = useMemo(() => daDareAperti(movimenti), [movimenti])
  return (
    <>
      <div className="frecce oggi-data">
        <button className="icona" aria-label="Giorno precedente" onClick={() => setGiorno(addGiorni(giorno, -1))}><Icona nome="sinistra" /></button>
        <h2>
          <button className="icona" onClick={() => selettore.current?.showPicker()}>
            <span aria-live="polite">{intestazioneGiorno(giorno, o)}</span><span className="sr-only">, scegli la data</span><Icona nome="giu" dim={16} />
          </button>
          <input ref={selettore} type="date" tabIndex={-1} aria-hidden="true" value={giorno} onChange={(e) => e.target.value && setGiorno(e.target.value)} />
        </h2>
        {giorno !== o && <button className="sec" onClick={() => (setGiorno(o), fuocoTitolo())}>Oggi</button>}
        <button className="icona" aria-label="Giorno successivo" onClick={() => setGiorno(addGiorni(giorno, 1))}><Icona nome="destra" /></button>
      </div>
      <div className="oggi-colonne">
        <div>
          <Rapido base={giorno} />
          <section className="oggi-movs" aria-label="Movimenti del giorno">
            {movs.length ? <ListaMovimenti movs={movs} /> : <p className="vuoto">Nessun movimento. Scrivi sopra “1,5 caffè” o tocca +</p>}
            {daDare.numero > 0 && (
              <button className="sec oggi-dadare" onClick={() => (setFiltro({ tipo: 'da_dare', aperti: true }), vai('Movimenti'))}>
                <span>Da dare aperti ({daDare.numero})</span><b className="importo">{euro(daDare.totale)}</b><Icona nome="destra" dim={18} />
              </button>
            )}
          </section>
        </div>
        <div>
          <div className="card oggi-riepilogo">
            <p className="oggi-speso">{nomi.giorno} <b>{euro(t.uscite)}</b></p>
            {movs.length > 0 && <RiquadroTotali t={t} />}
            <div className="oggi-periodi"><span>{nomi.settimana} <b>{euro(spese.settimana)}</b></span><span>{nomi.mese} <b>{euro(spese.mese)}</b></span></div>
          </div>
          <NotaGiorno key={giorno} giorno={giorno} />
        </div>
      </div>
    </>
  )
}
