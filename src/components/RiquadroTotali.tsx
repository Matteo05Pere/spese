import type { Totali } from '../calc'
import { euro } from '../format'

/** Il dettaglio dei totali: per metodo, investimenti, "da dare", "da avere". */
export function partiTotali(t: Totali): string[] {
  const metodi = Object.entries(t.perMetodo).filter(([, v]) => v.entrate || v.uscite)
  return [
    ...metodi.map(([m, v]) => `${m}: ${[v.entrate && `+${euro(v.entrate)}`, v.uscite && `−${euro(v.uscite)}`].filter(Boolean).join(' / ')}`),
    t.investimenti > 0 && `Investimenti: ${euro(t.investimenti)}`,
    t.daDare > 0 && `Da dare: ${euro(t.daDare)}`,
    t.daAvere > 0 && `Da avere: ${euro(t.daAvere)}`,
  ].filter((x) => typeof x === 'string')
}

/** Totali compatti: gli importi a zero non si mostrano, e il saldo solo se ci sono sia entrate sia uscite. */
export function RiquadroTotali({ t, titolo }: { t: Totali; titolo?: string }) {
  const parti = partiTotali(t)
  return (
    <section className="card">
      {titolo && <h3>{titolo}</h3>}
      <div className="tot">
        {t.entrate > 0 && <span>Entrate <b className="in">{euro(t.entrate)}</b></span>}
        {(t.uscite > 0 || !t.entrate) && <span>Uscite <b className="out">{euro(t.uscite)}</b></span>}
        {t.entrate > 0 && t.uscite > 0 && <span>Saldo <b>{euro(t.saldo)}</b></span>}
      </div>
      {parti.length > 0 && <div className="sub">{parti.map((x) => <span key={x}>{x}</span>)}</div>}
    </section>
  )
}
