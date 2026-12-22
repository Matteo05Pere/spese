import { useMemo, useRef, useState, type FormEvent } from 'react'
import { oggi } from '../date'
import { categoriaImparata } from '../frequenti'
import { daFoglio, importoTesto, testoSalvata, validaFoglio, type ErroreFoglio, type ValoriFoglio } from '../oggi'
import { useStato } from '../stato'
import { uid, useStore } from '../store'
import type { Movimento } from '../types'
import { ID_FORM, MovForm } from './MovForm'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

/** Foglio unico per aggiungere e modificare. Lo monta solo App: dalle schermate si apre con useStato().apriFoglio(). */
export function FoglioMovimento({ aperto, iniziale, onClose }: { aperto: boolean; iniziale: Partial<Movimento>; onClose: () => void }) {
  const stato = useStato()
  const attuale = useRef(stato) // "Vedi" si tocca dopo la chiusura: deve usare lo stato di quel momento
  attuale.current = stato
  const vedi = (data: string) => (attuale.current.setGiorno(data), attuale.current.vai('Oggi'))
  // la key fa ripartire il foglio da zero quando Duplica lo trasforma in un movimento nuovo
  return aperto ? <Foglio key={iniziale.id ?? 'nuovo'} iniziale={iniziale} onClose={onClose} vedi={vedi} /> : null
}

function Foglio({ iniziale, onClose, vedi }: { iniziale: Partial<Movimento>; onClose: () => void; vedi: (data: string) => void }) {
  const { dati, salva, elimina } = useStore()
  const { sezione, giorno, apriFoglio } = useStato()
  const { mostra } = useToast()
  const { metodi, categorie } = dati.impostazioni
  const modifica = !!iniziale.id
  const [f, setF] = useState({
    importo: importoTesto(iniziale.importo),
    tipo: iniziale.tipo ?? 'uscita',
    metodo: iniziale.metodo ?? metodi[0] ?? '',
    categoria: iniziale.categoria ?? null, // null = non scelta: la propone lo storico
    data: iniziale.data ?? oggi(),
    nota: iniziale.nota ?? '',
    chiuso: !!iniziale.chiuso,
  })
  const [err, setErr] = useState<ErroreFoglio | null>(null)
  const occupato = useRef(false) // un solo salvataggio (o eliminazione) alla volta
  const chiusura = useRef(false)
  const proposta = useMemo(
    () => (f.categoria === null ? categoriaImparata(dati.movimenti, f.nota, f.tipo, categorie.map((c) => c.nome)) : null),
    [f.categoria, f.nota, f.tipo, dati.movimenti, categorie],
  )
  const v: ValoriFoglio = { ...f, categoria: f.categoria ?? proposta ?? 'Altro' }

  // una volta sola: chiudere due volte tornerebbe indietro di due voci nella cronologia
  const chiudi = () => {
    if (chiusura.current) return
    chiusura.current = true
    onClose()
  }
  const esegui = async (op: () => Promise<boolean>, errore: string, fatto: () => void, sparisce = false) => {
    if (occupato.current) return
    occupato.current = true
    const ok = await op()
    occupato.current = false
    if (!ok) return setErr({ testo: errore })
    // la riga che aveva aperto il foglio non c'è più: senza focus nel foglio, Sheet lo porta sul titolo
    if (sparisce) (document.activeElement as HTMLElement | null)?.blur()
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
      mostra({ testo: testoSalvata(modifica, visibile, m.data), azione: visibile ? undefined : { etichetta: 'Vedi', onClick: () => vedi(m.data) } }))
  }
  const togli = () => {
    const m = iniziale as Movimento
    // stesso movimento, stesso id; se il ripristino fallisce si può riprovare
    const avvisa = (testo: string) => mostra({ testo, azione: { etichetta: 'Annulla', onClick: async () => { if (!(await salva(m))) avvisa('Ripristino non riuscito') } } })
    void esegui(() => elimina(m.id), 'Eliminazione non riuscita: riprova.', () => avvisa('Eliminata'), true)
  }
  // il nuovo foglio parte da ciò che si vede, comprese le modifiche non salvate; la data torna a oggi
  const duplica = () => apriFoglio({ ...(validaFoglio(v) ? iniziale : daFoglio(iniziale, v, '')), id: undefined, chiuso: undefined, data: oggi() })

  return (
    <Sheet aperto titolo={modifica ? 'Modifica movimento' : 'Nuovo movimento'} onClose={chiudi}
      piede={<>
        {modifica && <button type="button" className="sec oggi-elimina" onClick={togli}>Elimina</button>}
        {modifica && <button type="button" className="sec" onClick={duplica}>Duplica</button>}
        <button type="submit" form={ID_FORM}>Salva</button>
      </>}>
      <MovForm v={v} modifica={modifica} daStorico={!!proposta} errore={err} onCambia={(x) => (setErr(null), setF((p) => ({ ...p, ...x })))} onInvio={invia} />
    </Sheet>
  )
}
