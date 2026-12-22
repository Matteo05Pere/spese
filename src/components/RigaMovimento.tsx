import { dataBreve, euro, importoConSegno } from '../format'
import { fuocoTitolo } from '../fuoco'
import { useStato } from '../stato'
import { useStore } from '../store'
import { TIPO_LABEL, type Movimento } from '../types'
import { IconaCategoria } from './IconaCategoria'
import { useToast } from './Toast'

/** Una riga (<li>) di elenco: si apre da sola nel foglio, chi la usa passa solo il movimento. */
export function RigaMovimento({ m, mostraData }: { m: Movimento; mostraData?: boolean }) {
  const { salva, elimina } = useStore()
  const { apriFoglio } = useStato()
  const { mostra } = useToast()
  const voce = `${m.nota || m.categoria}, ${euro(m.importo)}`
  const togli = async () => {
    if (!(await elimina(m.id))) return
    fuocoTitolo() // la riga col focus sparisce
    mostra({ testo: `Eliminato: ${m.nota || m.categoria} ${euro(m.importo)}`, azione: { etichetta: 'Annulla', onClick: () => void salva(m) } })
  }
  return (
    <li>
      <IconaCategoria nome={m.categoria} />
      <div>
        <div>{m.nota || m.categoria}</div>
        <small>{[mostraData && dataBreve(m.data), m.nota && m.categoria, m.metodo, m.tipo !== 'uscita' && m.tipo !== 'entrata' && TIPO_LABEL[m.tipo]].filter(Boolean).join(' · ')}</small>
      </div>
      <b className={`importo${m.tipo === 'entrata' ? ' in' : ''}`}>{importoConSegno(m)}</b>
      <button className="icona" aria-label={`Modifica ${voce}`} onClick={() => apriFoglio(m)}>✎</button>
      <button className="icona" aria-label={`Elimina ${voce}`} onClick={togli}>✕</button>
    </li>
  )
}
