import { useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { oggi } from '../date'
import { daFoglio, importoTesto, testoAvviso, testoSalvata, validaFoglio, type ErroreFoglio, type ValoriFoglio } from '../oggi'
import { proponiCategoria } from '../parse'
import { useStato } from '../stato'
import { uid, useStore } from '../store'
import type { Movimento } from '../types'
import { ID_FORM, MovForm } from './MovForm'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

/** Foglio unico per aggiungere e modificare. Lo monta solo App: dalle schermate si apre con useStato().apriFoglio(). */
export function FoglioMovimento({ aperto, iniziale, onClose }: { aperto: boolean; iniziale: Partial<Movimento>; onClose: () => void }) {
  // la key fa ripartire il foglio da zero quando Duplica lo trasforma in un movimento nuovo
  return aperto ? <Foglio key={iniziale.id ?? 'nuovo'} iniziale={iniziale} onClose={onClose} /> : null
}

function Foglio({ iniziale, onClose }: { iniziale: Partial<Movimento>; onClose: () => void }) {
  const { dati, salva, elimina } = useStore()
  const { sezione, giorno, setGiorno, vai, apriFoglio } = useStato()
  const { mostra } = useToast()
  const { metodi, categorie } = dati.impostazioni
  const modifica = !!iniziale.id
  const [inizio] = useState({
    importo: importoTesto(iniziale.importo),
    tipo: iniziale.tipo ?? 'uscita',
    metodo: iniziale.metodo ?? metodi[0] ?? '',
    categoria: iniziale.categoria ?? null, // null = non scelta: la propone la nota
    data: iniziale.data ?? oggi(),
    nota: iniziale.nota ?? '',
    chiuso: !!iniziale.chiuso,
  })
  const [f, setF] = useState(inizio)
  const [err, setErr] = useState<ErroreFoglio | null>(null)
  const occupato = useRef(false) // un solo salvataggio (o eliminazione) alla volta
  const chiusura = useRef(false)
  const proposta = useMemo(
    () => (f.categoria === null ? proponiCategoria(f.nota, f.tipo, categorie, dati.movimenti) : 'Altro'),
    [f.categoria, f.nota, f.tipo, dati.movimenti, categorie],
  )
  const v: ValoriFoglio = { ...f, categoria: f.categoria ?? proposta }

  // una volta sola: chiudere due volte tornerebbe indietro di due voci nella cronologia
  const chiudi = () => {
    if (chiusura.current) return
    chiusura.current = true
    onClose()
  }
  const esegui = async (op: () => Promise<boolean>, errore: string, fatto: () => void) => {
    if (occupato.current) return
    occupato.current = true
    const ok = await op()
    occupato.current = false
    if (!ok) return setErr({ testo: errore })
    chiudi()
    fatto()
  }
  const invia = (e: FormEvent) => {
    e.preventDefault()
    const errore = validaFoglio(v)
    setErr(errore)
    if (errore) return document.getElementById(`mov-${errore.campo}`)?.focus()
    const m = daFoglio(iniziale, v, iniziale.id ?? uid())
    const visibile = sezione === 'Oggi' ? m.data === giorno : modifica
    void esegui(() => salva(m), 'Salvataggio non riuscito: riprova.', () =>
      mostra({ testo: testoAvviso(testoSalvata(modifica, visibile, m.data), m, dati.movimenti, dati.impostazioni, oggi()), azione: visibile ? undefined : { etichetta: 'Vedi', onClick: () => (setGiorno(m.data), vai('Oggi')) } }))
  }
  const togli = (e: MouseEvent) => {
    const fuoco = e.detail === 0 // da tastiera o lettore di schermo: il focus va su Annulla, che altrimenti è in fondo alla pagina
    const m = iniziale as Movimento
    // stesso movimento, stesso id; se il ripristino fallisce si può riprovare
    const avvisa = (testo: string) => mostra({ testo, fuoco, azione: { etichetta: 'Annulla', onClick: async () => { if (!(await salva(m))) avvisa('Ripristino non riuscito') } } })
    void esegui(() => elimina(m.id), 'Eliminazione non riuscita: riprova.', () => avvisa('Eliminata'))
  }
  // il nuovo foglio parte da ciò che si vede, comprese le modifiche non salvate; la data torna a oggi
  const duplica = () => apriFoglio({ ...(validaFoglio(v) ? iniziale : daFoglio(iniziale, v, '')), id: undefined, chiuso: undefined, data: oggi() })

  return (
    <Sheet aperto titolo={modifica ? 'Modifica movimento' : 'Nuovo movimento'} onClose={chiudi} sporco={JSON.stringify(f) !== JSON.stringify(inizio)}
      piede={<>
        {modifica && <button type="button" className="sec oggi-elimina" onClick={togli}>Elimina</button>}
        {modifica && <button type="button" className="sec" onClick={duplica}>Duplica</button>}
        <button type="submit" className="btn-principale" form={ID_FORM}>Salva</button>
      </>}>
      <MovForm v={v} modifica={modifica} proposta={proposta !== 'Altro'} errore={err} onCambia={(x) => (setErr(null), setF((p) => ({ ...p, ...x })))} onInvio={invia} />
    </Sheet>
  )
}
