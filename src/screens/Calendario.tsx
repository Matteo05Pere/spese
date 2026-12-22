import { perCategoria, perGiorno, totali } from '../calc'
import { stileCategoria } from '../categorie-stile'
import { Heatmap, percento, variazione } from '../components/Heatmap'
import { Icona } from '../components/Icone'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { Segmenti } from '../components/Segmenti'
import { fmtData, giorniNelMese, MESI, oggi } from '../date'
import { euro } from '../format'
import { fuocoTitolo } from '../fuoco'
import { useStato, type VistaCalendario } from '../stato'
import { useStore } from '../store'
import type { Movimento } from '../types'
import { AnnoVista } from './AnnoVista'

const VISTE = [['mese', 'Mese'], ['anno', 'Anno']] as const

/** Uscite previste a fine mese al ritmo attuale. Solo per il mese in corso e dal terzo giorno. `movs` = movimenti del mese. */
export function stimaFineMese(movs: Movimento[], mese: string, rif = oggi()): number | null {
  const passati = +rif.slice(8)
  if (!rif.startsWith(mese) || passati < 3) return null
  const spesa = totali(movs.filter((m) => m.data <= rif)).uscite
  if (!spesa) return null
  const [y, m] = mese.split('-').map(Number)
  // mai sotto quanto è già registrato (anche con date future)
  return Math.max(totali(movs).uscite, Math.round((spesa / passati) * giorniNelMese(y, m)))
}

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
  const { vista, vai, mese, setAnno } = useStato()
  const cambia = (v: VistaCalendario) => {
    if (v === 'anno') setAnno(+mese.slice(0, 4))
    vai('Calendario', v)
  }
  return (
    <>
      <Segmenti etichetta="Vista" valori={VISTE} valore={vista} onCambia={cambia} />
      {vista === 'mese' ? <MeseVista /> : <AnnoVista />}
    </>
  )
}

function MeseVista() {
  const { dati } = useStore()
  const { mese, setMese, giorno, setGiorno, vai } = useStato()
  const corrente = oggi().slice(0, 7)
  const [anno, m] = [+mese.slice(0, 4), mese.slice(5)]
  const movs = dati.movimenti.filter((x) => x.data.startsWith(mese))
  const apri = (g: string) => (setGiorno(g), vai('Oggi'))

  const anni = [anno, +corrente.slice(0, 4), ...dati.movimenti.map((x) => +x.data.slice(0, 4))]
  const primo = anni.reduce((a, b) => Math.min(a, b))
  const ultimo = anni.reduce((a, b) => Math.max(a, b))
  return (
    <>
      <h2 className="sr-only" aria-live="polite">{MESI[+m - 1]} {anno}</h2>
      <div className="frecce">
        <button className="icona" aria-label="Mese precedente" onClick={() => setMese(spostaMese(mese, -1))}><Icona nome="sinistra" /></button>
        <div className="cal-scelta">
          <select aria-label="Mese" value={m} onChange={(e) => setMese(`${anno}-${e.target.value}`)}>
            {MESI.map((nome, i) => <option key={nome} value={String(i + 1).padStart(2, '0')}>{nome}</option>)}
          </select>
          <select aria-label="Anno" value={anno} onChange={(e) => setMese(`${e.target.value}-${m}`)}>
            {Array.from({ length: ultimo - primo + 1 }, (_, i) => <option key={i}>{primo + i}</option>)}
          </select>
        </div>
        <button className="icona" aria-label="Mese successivo" onClick={() => setMese(spostaMese(mese, 1))}><Icona nome="destra" /></button>
      </div>
      {mese !== corrente && <button className="link cal-torna" onClick={() => (setMese(corrente), fuocoTitolo())}>Torna a questo mese</button>}
      <div className="colonne">
        <Heatmap mese={mese} movs={movs} onGiorno={apri} onMese={setMese} iniziale={giorno} />
        <Riepilogo mese={mese} movs={movs} onGiorno={apri} />
      </div>
    </>
  )
}

function Riepilogo({ mese, movs, onGiorno }: { mese: string; movs: Movimento[]; onGiorno: (g: string) => void }) {
  const { dati } = useStore()
  const { setFiltro, vai } = useStato()
  if (!movs.length) return <div className="lato"><p className="vuoto">Nessun movimento in questo mese.</p></div>

  const [y, m] = mese.split('-').map(Number)
  const t = totali(movs)
  const prima = spostaMese(mese, -1)
  const nomePrima = MESI[+prima.slice(5) - 1] + (prima.slice(0, 4) === mese.slice(0, 4) ? '' : ` ${prima.slice(0, 4)}`)
  const diff = variazione(dati.movimenti, mese, prima)
  const stima = stimaFineMese(movs, mese)
  const caro = giornoPiuCaro(movs)
  const categorie = perCategoria(movs).slice(0, 3)
  return (
    <div className="lato">
      <RiquadroTotali t={t} titolo="Riepilogo del mese" />
      {caro && (
        <section className="card cal-breve">
          <h3>In breve</h3>
          {diff !== null && (
            <p>Uscite: <b>{percento(diff)}</b> rispetto {/^a/.test(nomePrima) ? 'ad' : 'a'} {nomePrima}{oggi().startsWith(mese) && ', a pari giorno'}</p>
          )}
          {stima !== null && <p>Stima di fine mese: <b>{euro(stima)}</b> di uscite, al ritmo attuale</p>}
          <p>Giorno più caro: <button className="link" onClick={() => onGiorno(caro.data)}>{+caro.data.slice(8)} {MESI[m - 1]}</button> <b>{euro(caro.uscite)}</b></p>
        </section>
      )}
      {categorie.length > 0 && (
        <section className="card">
          <h3>Categorie principali</h3>
          <ul className="cal-cat">
            {categorie.map((c) => (
              <li key={c.categoria}>
                <span className="cal-riga">
                  <span><span aria-hidden="true">{stileCategoria(c.categoria).emoji}</span> {c.categoria}</span>
                  <span className="cal-uscite">{euro(c.totale)} · {Math.round((c.totale / t.uscite) * 100)}%</span>
                </span>
                <span className="cal-barra"><i style={{ width: `${(c.totale / t.uscite) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="sec cal-vedi" onClick={() => (setFiltro({ da: `${mese}-01`, a: `${mese}-${giorniNelMese(y, m)}` }), vai('Movimenti'))}>Vedi i movimenti del mese</button>
    </div>
  )
}
