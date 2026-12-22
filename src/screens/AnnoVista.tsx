import { inizioAnno } from '../analisi'
import { perMese, totali } from '../calc'
import { mediaMensile, percento, variazione } from '../components/Heatmap'
import { Icona } from '../components/Icone'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { MESI, oggi } from '../date'
import { euro } from '../format'
import { useStato } from '../stato'
import { useStore } from '../store'

export function AnnoVista() {
  const { dati } = useStore()
  const { anno, setAnno, setMese, vai } = useStato()
  const movs = dati.movimenti.filter((m) => m.data.startsWith(String(anno)))
  const pm = perMese(movs)
  const righe = MESI.map((nome, i) => {
    const mm = String(i + 1).padStart(2, '0')
    const k = `${anno}-${mm}`
    return { k, nome, t: pm[k] && totali(pm[k]), diff: pm[k] ? variazione(dati.movimenti, k, `${anno - 1}-${mm}`) : null }
  })
  const max = Math.max(1, ...righe.map((r) => r.t?.uscite ?? 0))
  const { media, mesi } = mediaMensile(movs)
  const diff = movs.length ? variazione(dati.movimenti, String(anno), String(anno - 1)) : null
  const base = inizioAnno(dati.movimenti, anno - 1)
  const adesso = oggi()
  const apri = (k: string) => (setMese(k), vai('Calendario', 'mese'))
  return (
    <>
      <div className="frecce">
        <button className="icona" aria-label="Anno precedente" onClick={() => setAnno(anno - 1)}><Icona nome="sinistra" /></button>
        <h2 aria-live="polite">{anno}</h2>
        <button className="icona" aria-label="Anno successivo" onClick={() => setAnno(anno + 1)}><Icona nome="destra" /></button>
      </div>
      <div className="colonne">
        <div className="lato">
          <RiquadroTotali t={totali(movs)} titolo="Totale dell’anno" />
          {mesi > 0 && (
            <section className="card cal-breve">
              <h3>In breve</h3>
              <p>Media: <b>{euro(media)}</b> di uscite al mese, su {mesi === 1 ? 'un mese' : `${mesi} mesi`} con movimenti</p>
              {diff !== null && <p>Uscite: <b>{percento(diff)}</b> rispetto al {anno - 1}{adesso.startsWith(String(anno)) && ', a pari giorno'}{base.parziale && base.primoMese && ` (${anno - 1} incompleto: dati da ${MESI[+base.primoMese.slice(5) - 1]})`}</p>}
            </section>
          )}
        </div>
        {!movs.length ? <p className="vuoto">Nessun movimento nel {anno}.</p> : <ul className="cal-mesi">
          {righe.filter((r) => r.t).reverse().map(({ k, nome, t, diff }) => {
            const inCorso = adesso.startsWith(k)
            return (
              <li key={k}>
                <button className={`cal-mese${inCorso ? ' cal-corrente' : ''}`} aria-current={inCorso ? 'date' : undefined} onClick={() => apri(k)}>
                  <span className="cal-riga">
                    <b className="cal-nome">{nome}</b>
                    {inCorso && <span className="cal-etichetta">in corso</span>}
                    {t ? <span className="cal-uscite"><small>Uscite</small> {euro(t.uscite)}</span> : <span className="cal-uscite cal-niente">nessun movimento</span>}
                  </span>
                  {t && (
                    <>
                      <span className="cal-barra"><i style={{ width: `${(t.uscite / max) * 100}%` }} /></span>
                      <span className="cal-sotto">
                        <span>Entrate {euro(t.entrate)}</span>
                        <span>Saldo {euro(t.saldo)}</span>
                        {diff !== null && <span>Uscite {percento(diff)} sul {anno - 1}{inCorso && ', a pari giorno'}</span>}
                      </span>
                    </>
                  )}
                </button>
              </li>
            )
          })}
        </ul>}
      </div>
    </>
  )
}
