import type { Totali } from '../calc'
import { euro } from '../format'

export function RiquadroTotali({ t, titolo }: { t: Totali; titolo?: string }) {
  return (
    <section className="card">
      {titolo && <h3>{titolo}</h3>}
      <div className="tot">
        <span>Entrate <b className="in">{euro(t.entrate)}</b></span>
        <span>Uscite <b className="out">{euro(t.uscite)}</b></span>
        <span>Saldo <b>{euro(t.saldo)}</b></span>
      </div>
      <div className="sub">
        {Object.entries(t.perMetodo).map(([m, v]) => (
          <span key={m}>{m}: +{euro(v.entrate)} / −{euro(v.uscite)}</span>
        ))}
        {t.investimenti > 0 && <span>Investimenti: {euro(t.investimenti)}</span>}
        {t.daDare > 0 && <span>Da dare: {euro(t.daDare)}</span>}
      </div>
    </section>
  )
}
