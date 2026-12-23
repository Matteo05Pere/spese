import { useMemo, useRef, type CSSProperties } from 'react'
import { statoBudget } from '../budget'
import { totali } from '../calc'
import { Icona, Portafoglio } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { NotaGiorno } from '../components/NotaGiorno'
import { Rapido } from '../components/Rapido'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { addGiorni, dataTitolo, oggi } from '../date'
import { dataBreve, euro } from '../format'
import { fuocoTitolo } from '../fuoco'
import { daDareAperti, giorniPrima, nomiPeriodi, speseCorrenti, testoBudget, ultimiSette } from '../oggi'
import { ordina } from '../ordina'
import { useStato } from '../stato'
import { useStore } from '../store'

/** Giorno prima e dopo: App le mette nella testata, accanto alle impostazioni. */
export function FrecceGiorno() {
  const { giorno, setGiorno } = useStato()
  const o = oggi()
  return (
    <>
      {giorno !== o && <button className="sec oggi-torna" onClick={() => (setGiorno(o), fuocoTitolo())}>Oggi</button>}
      <button className="icona" aria-label="Giorno precedente" onClick={() => setGiorno(addGiorni(giorno, -1))}><Icona nome="sinistra" /></button>
      <button className="icona" aria-label="Giorno successivo" onClick={() => setGiorno(addGiorni(giorno, 1))}><Icona nome="destra" /></button>
    </>
  )
}

export function Oggi() {
  const { movimenti } = useStore().dati
  const { giorno, setGiorno, setBozza, setFiltro, vai } = useStato()
  const o = oggi()
  const selettore = useRef<HTMLInputElement>(null)
  const movs = useMemo(() => ordina(movimenti.filter((m) => m.data === giorno)), [movimenti, giorno])
  const prima = useMemo(() => giorniPrima(movimenti, giorno), [movimenti, giorno])
  const daDare = useMemo(() => daDareAperti(movimenti), [movimenti])
  const t = totali(movs)
  const esempio = () => (setBozza('1,5 caffè'), document.getElementById('rapido')?.focus())
  return (
    <>
      <h2 className="oggi-data">
        <button className="icona" onClick={() => selettore.current?.showPicker()}>
          <span aria-live="polite">{dataTitolo(giorno, o)}</span><span className="sr-only">, scegli la data</span><Icona nome="giu" dim={18} />
        </button>
        <input ref={selettore} type="date" tabIndex={-1} aria-hidden="true" value={giorno} onChange={(e) => e.target.value && setGiorno(e.target.value)} />
      </h2>
      <div className="oggi-colonne">
        <Eroe giorno={giorno} uscite={t.uscite} />
        <div className="oggi-principale">
          <Rapido base={giorno} />
          <section className="oggi-movs" aria-label="Movimenti del giorno">
            {movs.length ? (
              <>
                <header className="titolo-sezione">
                  <h3>{giorno === o ? 'Oggi' : 'Movimenti'}</h3><span>{movs.length === 1 ? '1 movimento' : `${movs.length} movimenti`}</span>
                  {t.uscite > 0 && <span>−{euro(t.uscite)}</span>}
                </header>
                <ListaMovimenti movs={movs} />
                <RiquadroTotali t={t} />
              </>
            ) : (
              <div className="stato-vuoto">
                <Portafoglio />
                <p><b>{giorno === o ? 'Ancora niente oggi' : 'Niente in questo giorno'}</b></p>
                <p>Scrivi importo e nota qui sopra: la categoria si sceglie da sola.</p>
                <button type="button" className="sec" onClick={esempio}>Prova con “1,5 caffè”</button>
              </div>
            )}
            {daDare.numero > 0 && (
              <button className="oggi-dadare" onClick={() => (setFiltro({ tipo: 'da_dare', aperti: true }), vai('Movimenti'))}>
                <span className="tondo"><Icona nome="scambio" dim={18} /></span>
                <span>Da dare aperti ({daDare.numero})</span><b className="importo">{euro(daDare.totale)}</b><Icona nome="destra" dim={18} />
              </button>
            )}
          </section>
          {/* solo su PC: riempie la colonna con ciò che si vedrebbe tornando indietro di qualche giorno */}
          {prima.length > 0 && <div className="oggi-prima"><ListaMovimenti movs={prima} gruppi /></div>}
        </div>
        <NotaGiorno key={giorno} giorno={giorno} />
      </div>
    </>
  )
}

/** La scheda in cima: quanto si è speso nel giorno, negli ultimi sette, nella settimana, nel mese e quanto resta del budget. */
function Eroe({ giorno, uscite }: { giorno: string; uscite: number }) {
  const { movimenti, impostazioni } = useStore().dati
  const o = oggi(), mese = giorno.slice(0, 7)
  const nomi = nomiPeriodi(giorno, o)
  const spese = useMemo(() => speseCorrenti(movimenti, giorno), [movimenti, giorno])
  const sette = useMemo(() => ultimiSette(movimenti, giorno), [movimenti, giorno])
  const budget = useMemo(() => statoBudget(movimenti, impostazioni, mese, o).totale, [movimenti, impostazioni, mese, o])
  const quota = (n: number) => ({ '--q': `${n}%` }) as CSSProperties
  return (
    <section className="card-eroe" aria-label="Riepilogo delle spese">
      <p><small>{nomi.giorno}</small> <b className="num-eroe">{euro(uscite)}</b></p>
      <div className="sette" aria-hidden="true">
        {sette.map((g, i) => <span key={i} className={g.data === giorno ? 'ora' : undefined}><i style={quota(g.quota && Math.max(g.quota, 10))} />{g.lettera}</span>)}
      </div>
      <p className="sr-only">Ultimi 7 giorni: {sette.map((g) => `${dataBreve(g.data, o)} ${euro(g.uscite)}`).join(', ')}.</p>
      <div className="oggi-periodi">
        <span><small>{nomi.settimana}</small> <b>{euro(spese.settimana)}</b></span><span><small>{nomi.mese}</small> <b>{euro(spese.mese)}</b></span>
      </div>
      {budget && (
        <div className={`oggi-budget${budget.stato === 'superato' ? ' superato' : ''}`}>
          <i style={quota(Math.min(100, budget.perc))} />
          <small><span>{testoBudget(budget, mese < o.slice(0, 7))}</span> <span>budget {euro(budget.limite)}</span></small>
        </div>
      )}
    </section>
  )
}
