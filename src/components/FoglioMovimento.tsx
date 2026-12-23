import { useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { oggi } from '../date'
import { euro } from '../format'
import { campiLavoro, conLavoro, daFoglio, importoDaOre, importoTesto, propostaIniziale, testoAvviso, testoSalvata, validaFoglio, type ErroreFoglio, type CampiLavoro, type ValoriFoglio } from '../oggi'
import { annullaPagato, CATEGORIA_LAVORO, eLavoro, lavoroIniziale, pagato, ultimoLavoro } from '../lavoro'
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
  const { dati, salva, elimina, trasforma } = useStore()
  const { sezione, vistaMov, giorno, setGiorno, vai, apriFoglio } = useStato()
  const { mostra } = useToast()
  const { metodi, categorie } = dati.impostazioni
  const modifica = !!iniziale.id
  const [inizio] = useState(() => ({
    importo: importoTesto(iniziale.importo),
    tipo: iniziale.tipo ?? 'uscita',
    metodo: iniziale.metodo ?? metodi[0] ?? '',
    categoria: iniziale.categoria ?? null, // null = non scelta: la propone la nota
    data: iniziale.data ?? oggi(),
    nota: iniziale.nota ?? '',
    chiuso: !!iniziale.chiuso,
    // una registrazione nuova ripropone nome e paga dell'ultima
    lavoro: campiLavoro(lavoroIniziale(dati.movimenti, iniziale)),
  }))
  const [f, setF] = useState(inizio)
  const applicata = useRef(propostaIniziale(inizio.importo, inizio.lavoro)) // ultimo importo calcolato da ore × paga
  const [pagaAMano, setPagaAMano] = useState(false)
  const [err, setErr] = useState<ErroreFoglio | null>(null)
  const occupato = useRef(false) // un solo salvataggio (o eliminazione) alla volta
  const chiusura = useRef(false)
  const proposta = useMemo(() => {
    if (f.categoria !== null) return 'Altro'
    const p = proponiCategoria(f.nota, f.tipo, categorie, dati.movimenti)
    // "da avere" è quasi sempre una paga che deve ancora arrivare
    return p === 'Altro' && f.tipo === 'da_avere' && categorie.some((c) => c.nome === CATEGORIA_LAVORO) ? CATEGORIA_LAVORO : p
  }, [f.categoria, f.nota, f.tipo, dati.movimenti, categorie])
  const categoria = f.categoria ?? proposta
  const mostraLavoro = conLavoro(iniziale, f.tipo, categoria)
  // la paga solo riproposta non si salva senza ore
  const soloProposta = !modifica && !f.lavoro.ore.trim() && !pagaAMano && !iniziale.lavoro?.paga
  const v: ValoriFoglio = { ...f, categoria, lavoro: mostraLavoro ? { ...f.lavoro, ...(soloProposta && { paga: '' }) } : undefined }
  // i campi spariti contenevano qualcosa che salvando si perde
  const persi = !mostraLavoro && (Object.keys(iniziale.lavoro ?? {}).length > 0 || !!f.lavoro.ore.trim())

  const cambiaLavoro = (x: Partial<CampiLavoro>) => {
    setErr(null)
    const poi = { ...f.lavoro, ...x }
    if (x.paga !== undefined) setPagaAMano(true)
    // su una registrazione esistente il nome non cambia mai paga e importo: il passato non si tocca
    // il nome si scrive una lettera alla volta: se non (più) conosciuto torna la paga con cui si è aperto il foglio
    if (x.nome !== undefined && !modifica && !pagaAMano && !iniziale.lavoro?.paga) {
      const paga = ultimoLavoro(dati.movimenti, x.nome).paga
      poi.paga = paga ? importoTesto(paga) : inizio.lavoro.paga
    }
    // il periodo, e il nome su una registrazione esistente, non ricalcolano l'importo
    const calcola = x.ore !== undefined || x.paga !== undefined || poi.paga !== f.lavoro.paga
    const r = calcola ? importoDaOre(f.importo, applicata.current, poi) : { importo: f.importo, applicata: applicata.current }
    applicata.current = r.applicata
    setF({ ...f, lavoro: poi, importo: r.importo })
  }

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
    const inLavoro = sezione === 'Movimenti' && vistaMov === 'lavoro' && eLavoro(m)
    const visibile = sezione === 'Oggi' ? m.data === giorno : modifica || inLavoro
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
  const duplica = () => {
    const base = validaFoglio(v) ? iniziale : daFoglio(iniziale, v, '')
    const lavoro = base.lavoro && { ...base.lavoro, dal: undefined, al: undefined } // il periodo lavorato è di quella paga
    apriFoglio({ ...base, lavoro, id: undefined, chiuso: undefined, data: oggi() })
  }
  const incassa = () => {
    const errore = validaFoglio(v)
    setErr(errore)
    if (errore) return document.getElementById(`mov-${errore.campo}`)?.focus()
    // Annulla toglie solo il "Pagato": le modifiche fatte nel foglio restano
    const prima = daFoglio(iniziale, v, iniziale.id!)
    const m = pagato(prima, oggi())
    void esegui(() => salva(m), 'Salvataggio non riuscito: riprova.', () => avvisaIncasso(m, prima))
  }
  const avvisaIncasso = (m: Movimento, prima: Movimento) =>
    mostra({ testo: `Incassato oggi: ${euro(m.importo)}`, azione: { etichetta: 'Annulla', onClick: () => void trasforma((d) => annullaPagato(d, prima)) } })

  return (
    <Sheet aperto titolo={modifica ? 'Modifica movimento' : 'Nuovo movimento'} onClose={chiudi} sporco={JSON.stringify(f) !== JSON.stringify(inizio)}
      piede={<>
        {modifica && <button type="button" className="sec oggi-elimina" onClick={togli}>Elimina</button>}
        {modifica && <button type="button" className="sec" onClick={duplica}>Duplica</button>}
        {modifica && f.tipo === 'da_avere' && <button type="button" className="sec" onClick={incassa}>Pagato</button>}
        <button type="submit" className="btn-principale" form={ID_FORM}>Salva</button>
      </>}>
      <MovForm v={{ ...v, lavoro: mostraLavoro ? f.lavoro : undefined }} modifica={modifica} proposta={proposta !== 'Altro'} errore={err} persi={persi} onCambiaLavoro={cambiaLavoro} onCambia={(x) => (setErr(null), setF((p) => ({ ...p, ...x })))} onInvio={invia} />
    </Sheet>
  )
}
