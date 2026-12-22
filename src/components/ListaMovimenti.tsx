import { perGiorno, totali } from '../calc'
import { euro, intestazioneGiorno } from '../format'
import { ordina } from '../ordina'
import type { Movimento } from '../types'
import { RigaMovimento } from './RigaMovimento'

/**
 * Elenco di movimenti. Con `gruppi`: ordinati dal più recente, un riquadro per giorno con il totale
 * (calcolato sui `movs` ricevuti: non passare giorni tagliati a metà). Senza: nell'ordine ricevuto.
 */
export function ListaMovimenti({ movs, gruppi, mostraData }: { movs: Movimento[]; gruppi?: boolean; mostraData?: boolean }) {
  if (!movs.length) return <p className="vuoto">Nessun movimento.</p>
  if (!gruppi) return <ul className="lista oggi-lista">{movs.map((m) => <RigaMovimento key={m.id} m={m} mostraData={mostraData} />)}</ul>
  return Object.entries(perGiorno(ordina(movs))).map(([g, lista]) => {
    const t = totali(lista)
    const totale = [t.uscite > 0 && `−${euro(t.uscite)}`, t.entrate > 0 && `+${euro(t.entrate)}`].filter(Boolean).join(' · ')
    return (
      <section key={g} className="gruppo" aria-labelledby={`g-${g}`}>
        <header className="gruppo-testa"><h3 id={`g-${g}`}>{intestazioneGiorno(g)}</h3><span>{totale}</span></header>
        <ul className="lista oggi-lista">{lista.map((m) => <RigaMovimento key={m.id} m={m} />)}</ul>
      </section>
    )
  })
}
