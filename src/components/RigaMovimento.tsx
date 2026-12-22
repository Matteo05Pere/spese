import { dataBreve, importoConSegno } from '../format'
import { useStato } from '../stato'
import { TIPO_LABEL, type Movimento } from '../types'
import { IconaCategoria } from './IconaCategoria'

/** Una riga (<li>) di elenco: tutta la riga è un pulsante che apre il foglio di modifica (lì c'è Elimina). */
export function RigaMovimento({ m, mostraData }: { m: Movimento; mostraData?: boolean }) {
  const { apriFoglio } = useStato()
  const saldato = m.tipo === 'da_dare' && m.chiuso
  const tipo = saldato ? 'Saldato' : m.tipo !== 'uscita' && m.tipo !== 'entrata' && TIPO_LABEL[m.tipo]
  return (
    <li>
      <button type="button" className={`oggi-riga${saldato ? ' saldato' : ''}`} aria-haspopup="dialog" onClick={() => apriFoglio(m)}>
        <IconaCategoria nome={m.categoria} />
        <span className="oggi-corpo">
          <span className="oggi-testo">
            {m.nota || m.categoria}{' '}
            <small>{[mostraData && dataBreve(m.data), m.nota && m.categoria, m.metodo, tipo].filter(Boolean).join(' · ')}</small>
          </span>{' '}
          <b className={`importo${m.tipo === 'entrata' ? ' in' : ''}`}>{importoConSegno(m)}</b>
        </span>
      </button>
    </li>
  )
}
