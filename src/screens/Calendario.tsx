import { useRef } from 'react'
import { stimaFineMese } from '../analisi'
import { perCategoria, perGiorno, totali } from '../calc'
import { coloreCategoria } from '../categorie-stile'
import { Heatmap, percento, variazione } from '../components/Heatmap'
import { IconaCategoria } from '../components/IconaCategoria'
import { Icona } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { NotaGiorno } from '../components/NotaGiorno'
import { partiTotali } from '../components/RiquadroTotali'
import { Segmenti } from '../components/Segmenti'
import { dataTitolo, fmtData, giorniNelMese, MESI, oggi } from '../date'
import { euro } from '../format'
import { fuocoTitolo } from '../fuoco'
import { ordina } from '../ordina'
import { useStato, type VistaCalendario } from '../stato'
import { useStore } from '../store'
import type { Movimento } from '../types'
import { AnnoVista } from './AnnoVista'

const VISTE = [['mese', 'Mese'], ['anno', 'Anno']] as const

/** Giorno con più uscite; a parità il primo. null se non ce ne sono. */
export function giornoPiuCaro(movs: Movimento[]): { data: string; uscite: number } | null {
  const giorni = Object.entries(perGiorno(movs)).map(([data, x]) => ({ data, uscite: totali(x).uscite }))
  return giorni.filter((g) => g.uscite > 0).sort((a, b) => b.uscite - a.uscite || (a.data < b.data ? -1 : 1))[0] ?? null
}

export const spostaMese = (mese: string, n: number) => {
  const [y, m] = mese.split('-').map(Number)
  return fmtData(new Date(y, m - 1 + n, 1)).slice(0, 7)
}

export function Calendario() {
  const { vista, vai, mese, setMese, setAnno } = useStato()
  const corrente = oggi().slice(0, 7)
  const cambia = (v: VistaCalendario) => {
    if (v === 'anno') setAnno(+mese.slice(0, 4))
    vai('Calendario', v)
  }
  return (
    <div className="cal">
      <div className="cal-viste">
        <Segmenti etichetta="Vista" valori={VISTE} valore={vista} onCambia={cambia} />
        {vista === 'mese' && mese !== corrente && <button className="sec" aria-label="Torna a questo mese" onClick={() => (setMese(corrente), fuocoTitolo())}>Questo mese</button>}
      </div>
      {vista === 'mese' ? <MeseVista /> : <AnnoVista />}
    </div>
  )
}

function MeseVista() {
  const { dati } = useStore()
  const { mese, setMese, giorno, setGiorno } = useStato()
  const dettaglio = useRef<HTMLDivElement>(null)
  const corrente = oggi().slice(0, 7)
  const [anno, m] = [+mese.slice(0, 4), mese.slice(5)]
  const movs = dati.movimenti.filter((x) => x.data.startsWith(mese))
  const scegli = (g: string) => {
    setGiorno(g)
    // sul telefono il dettaglio sta sotto la griglia: se è fuori vista lo si fa affiorare
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
    dettaglio.current?.scrollIntoView({ block: 'nearest', behavior: calmo ? 'auto' : 'smooth' })
  }

  const anni = [anno, +corrente.slice(0, 4), ...dati.movimenti.map((x) => +x.data.slice(0, 4))]
  const primo = anni.reduce((a, b) => Math.min(a, b))
  const ultimo = anni.reduce((a, b) => Math.max(a, b))
  return (
    <>
      <h2 className="sr-only" aria-live="polite">{MESI[+m - 1]} {anno}</h2>
      <div className="cal-testa">
        <div className="cal-scelta">
          <select aria-label="Mese" value={m} onChange={(e) => setMese(`${anno}-${e.target.value}`)}>
            {MESI.map((nome, i) => <option key={nome} value={String(i + 1).padStart(2, '0')}>{nome}</option>)}
          </select>
          <select aria-label="Anno" value={anno} onChange={(e) => setMese(`${e.target.value}-${m}`)}>
            {Array.from({ length: ultimo - primo + 1 }, (_, i) => <option key={i}>{primo + i}</option>)}
          </select>
          <Icona nome="giu" dim={18} />
        </div>
        <button className="icona" aria-label="Mese precedente" onClick={() => setMese(spostaMese(mese, -1))}><Icona nome="sinistra" /></button>
        <button className="icona" aria-label="Mese successivo" onClick={() => setMese(spostaMese(mese, 1))}><Icona nome="destra" /></button>
      </div>
      <div className="cal-colonne">
        <EroeMese mese={mese} movs={movs} />
        <Heatmap mese={mese} movs={movs} onGiorno={scegli} onMese={setMese} scelto={giorno} />
        <div className="cal-giorno">
          <div ref={dettaglio} className="cal-ancora" />
          {giorno.startsWith(mese) ? <Giorno giorno={giorno} movs={movs} /> : <p className="cal-scegli"><Icona nome="calendario" dim={20} />Scegli un giorno per vederne movimenti e nota.</p>}
        </div>
        {movs.length > 0 && <Riepilogo mese={mese} movs={movs} onGiorno={scegli} />}
      </div>
    </>
  )
}

/** Il totale del mese in una scheda bassa, con la stima se il mese è in corso. */
function EroeMese({ mese, movs }: { mese: string; movs: Movimento[] }) {
  const { dati } = useStore()
  const t = totali(movs)
  const stima = stimaFineMese(dati.movimenti, mese, oggi())
  return (
    <section className="card-eroe cal-eroe" aria-label="Totale del mese">
      <p><small>Uscite di {MESI[+mese.slice(5) - 1]}</small> <b className="num-eroe">{euro(t.uscite)}</b></p>
      {!movs.length && <p><small>Nessun movimento in questo mese.</small></p>}
      {(stima !== null || t.entrate > 0) && (
        <div className="cal-fatti">
          {stima !== null && <span><small>Stima fine mese</small> <b>circa {euro(stima).replace(',00', '')}</b></span>}
          {t.entrate > 0 && <span><small>Entrate</small> <b>{euro(t.entrate)}</b></span>}
          {t.entrate > 0 && t.uscite > 0 && <span><small>Saldo</small> <b>{euro(t.saldo)}</b></span>}
        </div>
      )}
    </section>
  )
}

/** Movimenti e nota del giorno scelto nella griglia. */
function Giorno({ giorno, movs }: { giorno: string; movs: Movimento[] }) {
  const { vai, apriFoglio } = useStato()
  const lista = ordina(movs.filter((x) => x.data === giorno))
  const t = totali(lista)
  return (
    <section aria-labelledby="cal-giorno">
      <header className="titolo-sezione">
        <h3 id="cal-giorno" aria-live="polite">{dataTitolo(giorno)}</h3>
        <span>{[t.uscite > 0 && `−${euro(t.uscite)}`, t.entrate > 0 && `+${euro(t.entrate)}`].filter(Boolean).join(' · ')}</span>
      </header>
      {lista.length ? <ListaMovimenti movs={lista} /> : (
        <div className="card cal-libero">
          <p>Nessun movimento in questo giorno.</p>
          <button className="sec" onClick={() => apriFoglio({ data: giorno })}>Aggiungi</button>
        </div>
      )}
      <NotaGiorno key={giorno} giorno={giorno} />
      <button className="link cal-apri" onClick={() => vai('Oggi')}>Apri la pagina del giorno</button>
    </section>
  )
}

function Riepilogo({ mese, movs, onGiorno }: { mese: string; movs: Movimento[]; onGiorno: (g: string) => void }) {
  const { dati } = useStore()
  const { setFiltro, vai } = useStato()
  const [y, m] = mese.split('-').map(Number)
  const t = totali(movs)
  const prima = spostaMese(mese, -1)
  const nomePrima = MESI[+prima.slice(5) - 1] + (prima.slice(0, 4) === mese.slice(0, 4) ? '' : ` ${prima.slice(0, 4)}`)
  const diff = variazione(dati.movimenti, mese, prima)
  const caro = giornoPiuCaro(movs)
  const parti = partiTotali(t)
  const categorie = perCategoria(movs).slice(0, 3)
  return (
    <div className="cal-riepilogo">
      {categorie.length > 0 && (
        <section className="card">
          <h3>Categorie principali</h3>
          <ul className="cal-cat">
            {categorie.map((c) => (
              <li key={c.categoria}>
                <IconaCategoria nome={c.categoria} />
                <span className="cal-riga">
                  <span>{c.categoria} <small>{Math.round((c.totale / t.uscite) * 100)}%</small></span>
                  <b className="importo">{euro(c.totale)}</b>
                  <span className="cal-barra"><i className="colore-cat" style={{ ...coloreCategoria(c.categoria), width: `${(c.totale / categorie[0].totale) * 100}%` }} /></span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card cal-breve">
        <h3>In breve</h3>
        {diff !== null && (
          <p>Uscite: <b>{percento(diff)}</b> rispetto {/^a/.test(nomePrima) ? 'ad' : 'a'} {nomePrima}{oggi().startsWith(mese) && ', a pari giorno'}</p>
        )}
        {caro && <p>Giorno più caro: <button className="link" onClick={() => onGiorno(caro.data)}>{+caro.data.slice(8)} {MESI[m - 1]}</button> <b>{euro(caro.uscite)}</b></p>}
        {parti.length > 0 && <div className="sub">{parti.map((x) => <span key={x}>{x}</span>)}</div>}
      </section>
      <button className="sec cal-vedi" onClick={() => (setFiltro({ da: `${mese}-01`, a: `${mese}-${giorniNelMese(y, m)}` }), vai('Movimenti'))}>Vedi i movimenti del mese</button>
    </div>
  )
}
