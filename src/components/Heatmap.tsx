import { perGiorno, totali } from '../calc'
import { giorniNelMese, MESI, oggi } from '../date'
import { euro, euroBreve } from '../format'
import type { Movimento } from '../types'

/** Griglia di un mese (YYYY-MM). `movs` = movimenti di quel mese. */
export function Heatmap({ mese, movs, onGiorno }: { mese: string; movs: Movimento[]; onGiorno: (g: string) => void }) {
  const [y, m] = mese.split('-').map(Number)
  const pg = perGiorno(movs)
  const vuoti = (new Date(y, m - 1, 1).getDay() + 6) % 7 // settimana da lunedì
  return (
    <div className="cal">
      {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, i) => <b key={i} className="cal-h">{d}</b>)}
      {Array.from({ length: vuoti }, (_, i) => <span key={`v${i}`} />)}
      {Array.from({ length: giorniNelMese(y, m) }, (_, i) => {
        const g = `${mese}-${String(i + 1).padStart(2, '0')}`
        const t = totali(pg[g] ?? [])
        return (
          <button key={g} className={`cella${g === oggi() ? ' oggi' : ''}`} onClick={() => onGiorno(g)} aria-label={`${i + 1} ${MESI[m - 1]}: uscite ${euro(t.uscite)}${t.entrate > 0 ? `, entrate ${euro(t.entrate)}` : ''}`}>
            <span>{i + 1}</span>
            {t.uscite > 0 && <small className="out">{euroBreve(t.uscite)}</small>}
            {t.entrate > 0 && <small className="in">+{euroBreve(t.entrate)}</small>}
          </button>
        )
      })}
    </div>
  )
}
