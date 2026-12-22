import { dataBreve, euro } from '../format'
import type { Movimento } from '../types'
import { ID_FORM, MovForm } from './MovForm'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

/** Foglio unico per aggiungere e modificare. Lo monta solo App: dalle schermate si apre con useStato().apriFoglio(). */
export function FoglioMovimento({ aperto, iniziale, onClose }: { aperto: boolean; iniziale: Partial<Movimento>; onClose: () => void }) {
  const { mostra } = useToast()
  const modifica = !!iniziale.id
  const fatto = (m: Movimento) => {
    onClose()
    mostra({ testo: `${modifica ? 'Modificato' : 'Aggiunto'}: ${m.nota || m.categoria} ${euro(m.importo)} · ${dataBreve(m.data)}` })
  }
  return (
    <Sheet aperto={aperto} titolo={modifica ? 'Modifica movimento' : 'Nuovo movimento'} onClose={onClose}
      piede={<><button type="button" className="sec" onClick={onClose}>Annulla</button><button type="submit" form={ID_FORM}>Salva</button></>}>
      <MovForm iniziale={iniziale} onFatto={fatto} />
    </Sheet>
  )
}
