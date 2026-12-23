import { useMemo } from 'react'
import { Portafoglio } from '../components/Icone'
import { RigaMovimento } from '../components/RigaMovimento'
import { useToast } from '../components/Toast'
import { MESI, oggi } from '../date'
import { euro } from '../format'
import { fuocoTitolo } from '../fuoco'
import { annullaPagato, anniLavoro, daAvere, eLavoro, oreTesto, segnaPagato, type Anno, type Voce } from '../lavoro'
import { useStato } from '../stato'
import { useStore } from '../store'
import type { Movimento } from '../types'

const oreEMedia = (v: Voce) => (v.ore ? `${oreTesto(v.ore)} h · ${euro(v.media!)}/h` : 'senza ore')
const nomeMese = (m: string) => MESI[+m.slice(5) - 1].replace(/^./, (c) => c.toUpperCase())

/** La vista Lavoro dentro Movimenti: gli stessi movimenti, raggruppati per anno di pagamento. */
export function Lavoro() {
  const { dati, trasforma } = useStore()
  const { apriFoglio } = useStato()
  const { mostra } = useToast()
  const anni = useMemo(() => anniLavoro(dati.movimenti, oggi().slice(0, 4)), [dati.movimenti])
  const attesi = useMemo(() => daAvere(dati.movimenti), [dati.movimenti])
  const incassa = async (m: Movimento, fuoco: boolean) => {
    if (!fuoco) fuocoTitolo() // la riga sparisce
    if (!(await trasforma((d) => segnaPagato(d, m.id, oggi())))) return
    mostra({ testo: `Incassato oggi: ${euro(m.importo)}`, fuoco, azione: { etichetta: 'Annulla', onClick: () => void trasforma((d) => annullaPagato(d, m)) } })
  }

  if (!dati.movimenti.some(eLavoro))
    return (
      <div className="stato-vuoto">
        <Portafoglio />
        <p><b>Nessun guadagno da lavoro</b></p>
        <p>Aggiungi un’entrata nella categoria Lavoro, con ore e paga se vuoi.</p>
        <button onClick={() => apriFoglio()}>Aggiungi il primo</button>
      </div>
    )
  return (
    <div className="lav">
      {attesi.length > 0 && (
        <section aria-labelledby="lav-attesi">
          <header className="titolo-sezione"><h3 id="lav-attesi">Da avere</h3><span>{euro(attesi.reduce((s, m) => s + m.importo, 0))}</span></header>
          <ul className="lista riquadro lav-attesi">
            {attesi.map((m) => <RigaMovimento key={m.id} m={m} mostraData azione={<button type="button" className="sec" aria-label={`Segna come pagato: ${m.lavoro?.nome || m.nota || m.categoria} ${euro(m.importo)}`} onClick={(e) => void incassa(m, e.detail === 0)}>Pagato</button>} />)}
          </ul>
        </section>
      )}
      {anni.map((a) => <BloccoAnno key={a.anno} a={a} aperto={a.anno === oggi().slice(0, 4)} />)}
    </div>
  )
}

function BloccoAnno({ a, aperto }: { a: Anno; aperto: boolean }) {
  return (
    <details className="card lav-anno" open={aperto}>
      <summary>
        <h3>{a.anno}</h3>
        <b className="importo in">{euro(a.guadagnato)}</b>
        <small>{oreEMedia(a)}</small>
      </summary>
      <dl className="lav-conti">
        <div><dt>Guadagnato</dt><dd>{euro(a.guadagnato)}</dd></div>
        <div><dt>Speso</dt><dd>{euro(a.speso)}</dd></div>
        <div><dt>Rimasto</dt><dd>{euro(a.rimasto)}</dd></div>
      </dl>
      {a.senzaOre > 0 && <p className="lav-nota">{a.senzaOre} senza ore, fuori dalla media.</p>}
      {a.lavori.some((l) => l.nome) && (
        <>
          <h4>Per lavoro</h4>
          <ul className="lav-lavori">
            {a.lavori.map((l) => (
              <li key={l.nome}><span>{l.nome || 'Senza nome'} <small>{oreEMedia(l)}</small></span><b className="importo">{euro(l.guadagnato)}</b></li>
            ))}
          </ul>
        </>
      )}
      <h4>Mesi</h4>
      {a.mesi.map((m) => (
        <details key={m.mese} className="lav-mese">
          <summary>
            <span>{nomeMese(m.mese)}</span>
            <b className="importo">{euro(m.guadagnato)}</b>
            <small>{oreEMedia(m)} · speso {euro(m.speso)} · rimasto {euro(m.rimasto)}</small>
          </summary>
          {m.movimenti.length > 0 && <ul className="lista">{m.movimenti.map((x) => <RigaMovimento key={x.id} m={x} mostraData segnaOre />)}</ul>}
        </details>
      ))}
    </details>
  )
}
