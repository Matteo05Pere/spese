import type { ReactNode } from 'react'
import { dataBreve, importoConSegno } from '../format'
import { oreTesto } from '../lavoro'
import { useStato } from '../stato'
import { TIPO_LABEL, type Movimento } from '../types'
import { IconaCategoria } from './IconaCategoria'

/** Una riga (<li>) di elenco: tutta la riga è un pulsante che apre il foglio di modifica (lì c'è Elimina). */
export function RigaMovimento({ m, mostraData, segnaOre, azione }: { m: Movimento; mostraData?: boolean; segnaOre?: boolean; azione?: ReactNode }) {
  const ore = m.lavoro?.ore ? `${oreTesto(m.lavoro.ore)} h` : segnaOre && 'senza ore'
  const { apriFoglio } = useStato()
  const saldato = m.tipo === 'da_dare' && m.chiuso
  // con il pulsante "Pagato" accanto, "Da avere" è già il titolo della sezione
  const tipo = saldato ? 'Saldato' : !azione && m.tipo !== 'uscita' && m.tipo !== 'entrata' && TIPO_LABEL[m.tipo]
  const titolo = m.nota || m.lavoro?.nome || m.categoria
  return (
    <li>
      <button type="button" className={`riga${saldato ? ' saldato' : ''}`} aria-haspopup="dialog" onClick={() => apriFoglio(m)}>
        <IconaCategoria nome={m.categoria} />
        <span className="riga-corpo">
          <span className="riga-testo">
            {titolo}{' '}
            <small>{[mostraData && dataBreve(m.data), m.nota && m.categoria, m.nota && m.lavoro?.nome, ore, m.metodo, tipo].filter(Boolean).join(' · ')}</small>
          </span>{' '}
          <b className={`importo${m.tipo === 'entrata' ? ' in' : ''}`}>{importoConSegno(m)}</b>
        </span>
      </button>
      {azione}
    </li>
  )
}
