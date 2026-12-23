import { useRef, type FormEvent } from 'react'
import { oggi } from '../date'
import { dataBreve, euro } from '../format'
import { testoAvviso } from '../oggi'
import { importoAmbiguo, parseRapido } from '../parse'
import { useStato } from '../stato'
import { uid, useStore } from '../store'
import { TIPO_LABEL } from '../types'
import { Icona } from './Icone'
import { IconaCategoria } from './IconaCategoria'
import { useToast } from './Toast'

/** Inserimento rapido. `base` = data usata se il testo non ne contiene una (il giorno visualizzato). */
export function Rapido({ base }: { base: string }) {
  const { dati, salva } = useStore()
  const { bozza: v, setBozza: setV, setGiorno, vai } = useStato()
  const { mostra } = useToast()
  const invio = useRef(false)
  const b = v.trim() ? parseRapido(v, dati.impostazioni, oggi(), base, dati.movimenti) : null
  const invia = async (e: FormEvent) => {
    e.preventDefault()
    if (!b || invio.current) return
    invio.current = true
    const m = { id: uid(), ...b }
    const ok = await salva(m)
    invio.current = false
    if (!ok) return
    setV((x) => (x === v ? '' : x)) // non cancella ciò che si è scritto nel frattempo
    const o = oggi()
    mostra({
      testo: testoAvviso(b.data === o && base === o ? 'Aggiunta' : `Aggiunta a ${dataBreve(b.data)}`, m, dati.movimenti, dati.impostazioni, o),
      azione: b.data === base ? undefined : { etichetta: 'Vedi', onClick: () => (setGiorno(b.data), vai('Oggi')) },
    })
  }
  return (
    <form className="oggi-rapido" onSubmit={invia}>
      <label htmlFor="rapido" className="sr-only">Inserimento rapido</label>
      <div className="rapido">
        <Icona nome="lampo" dim={22} />
        <input id="rapido" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setV('')}
          placeholder="1,5 caffè carta" autoComplete="off" autoCapitalize="none" enterKeyHint="done" aria-describedby="rapido-letto" />
        <button type="submit" aria-label="Aggiungi" aria-disabled={!b}><Icona nome="invia" /></button>
      </div>
      {/* sempre presente, anche vuoto: altrimenti l'anteprima spesso non viene annunciata */}
      <p id="rapido-letto" className="anteprima" aria-live="polite">
        {b && <><IconaCategoria nome={b.categoria} /><span><b>{TIPO_LABEL[b.tipo]} {euro(b.importo)}</b> · {b.categoria} · {b.metodo} · {dataBreve(b.data)}{b.nota && ` · “${b.nota}”`}</span></>}
        {!b && v.trim() && (importoAmbiguo(v) ? 'Importo non chiaro: scrivi le migliaia senza spazio, per esempio 1000 o 1.000' : 'Serve un importo valido, per esempio 1,5 caffè')}
      </p>
    </form>
  )
}
