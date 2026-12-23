import { inizioAnno } from '../analisi'
import { perMese, totali } from '../calc'
import { mediaMensile, percento, variazione } from '../components/Heatmap'
import { Icona, Portafoglio } from '../components/Icone'
import { partiTotali } from '../components/RiquadroTotali'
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
  const t = totali(movs), parti = partiTotali(t)
  const max = Math.max(1, ...righe.map((r) => r.t?.uscite ?? 0))
  const { media, mesi } = mediaMensile(movs)
  const diff = movs.length ? variazione(dati.movimenti, String(anno), String(anno - 1)) : null
  const base = inizioAnno(dati.movimenti, anno - 1)
  const adesso = oggi()
  const apri = (k: string) => (setMese(k), vai('Calendario', 'mese'))
  return (
    <>
      <div className="cal-testa">
        <h2 aria-live="polite">{anno}</h2>
        <button className="icona" aria-label="Anno precedente" onClick={() => setAnno(anno - 1)}><Icona nome="sinistra" /></button>
        <button className="icona" aria-label="Anno successivo" onClick={() => setAnno(anno + 1)}><Icona nome="destra" /></button>
      </div>
      {!movs.length ? (
        <div className="stato-vuoto"><Portafoglio /><p><b>Nessun movimento nel {anno}</b></p><p>Cambia anno con le frecce qui sopra.</p></div>
      ) : (
        <div className="colonne">
          <div className="lato">
            <section className="card-eroe cal-eroe" aria-label="Totale dell’anno">
              <p><small>Uscite del {anno}</small> <b className="num-eroe">{euro(t.uscite)}</b></p>
              <div className="cal-fatti">
                {t.entrate > 0 && <span><small>Entrate</small> <b>{euro(t.entrate)}</b></span>}
                {t.entrate > 0 && t.uscite > 0 && <span><small>Saldo</small> <b>{euro(t.saldo)}</b></span>}
              </div>
            </section>
            <section className="card cal-breve">
              <h3>In breve</h3>
              <p>Media: <b>{euro(media)}</b> di uscite al mese, su {mesi === 1 ? 'un mese' : `${mesi} mesi`} con movimenti</p>
              {diff !== null && <p>Uscite: <b>{percento(diff)}</b> rispetto al {anno - 1}{adesso.startsWith(String(anno)) && ', a pari giorno'}{base.parziale && base.primoMese && ` (${anno - 1} incompleto: dati da ${MESI[+base.primoMese.slice(5) - 1]})`}</p>}
              {parti.length > 0 && <div className="sub">{parti.map((x) => <span key={x}>{x}</span>)}</div>}
            </section>
          </div>
          <ul className="cal-mesi">
            {righe.map(({ k, nome, t, diff }) => {
              const inCorso = adesso.startsWith(k)
              return (
                <li key={k}>
                  <button className={`cal-mese${inCorso ? ' cal-corrente' : ''}${t ? '' : ' cal-niente'}`} aria-current={inCorso ? 'date' : undefined} onClick={() => apri(k)}>
                    <span className="cal-nome"><b>{nome}</b>{inCorso && <> <span className="pill">in corso</span></>}</span>
                    {t ? (
                      <>
                        <b className="cal-totale"><span className="sr-only">Uscite </span>{euro(t.uscite)}</b>
                        <span className="cal-barra"><i style={{ width: `${(t.uscite / max) * 100}%` }} /></span>
                        <small>
                          {diff !== null && <span><span className="sr-only">Uscite </span>{percento(diff)} sul {anno - 1}{inCorso && <span className="sr-only">, a pari giorno</span>}</span>}
                          {t.entrate > 0 && <span>Saldo {euro(t.saldo)}</span>}
                        </small>
                      </>
                    ) : <small>Nessun movimento</small>}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </>
  )
}
