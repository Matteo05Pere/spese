import { useMemo, type FormEvent } from 'react'
import { addGiorni, oggi } from '../date'
import { euro } from '../format'
import { frequenti } from '../frequenti'
import { importoTesto, type ErroreFoglio, type ValoriFoglio } from '../oggi'
import { useStore } from '../store'
import { TIPO_LABEL, type Tipo } from '../types'
import { IconaCategoria } from './IconaCategoria'
import { Segmenti } from './Segmenti'

/** Id del form: il pulsante Salva sta nel piede del foglio e lo richiama con form={ID_FORM}. */
export const ID_FORM = 'mov-form'

interface Props {
  v: ValoriFoglio
  modifica: boolean
  proposta: boolean // la categoria mostrata è ricavata dalla nota, non scelta
  errore: ErroreFoglio | null
  onCambia: (x: Partial<ValoriFoglio>) => void
  onInvio: (e: FormEvent) => void
}

/** I campi del foglio movimento; stato e salvataggio stanno in FoglioMovimento. */
export function MovForm({ v, modifica, proposta, errore, onCambia, onInvio }: Props) {
  const { dati } = useStore()
  const { metodi, categorie } = dati.impostazioni
  const o = oggi()
  const pronte = useMemo(() => (modifica ? [] : frequenti(dati.movimenti, o, 6, categorie.map((c) => c.nome))), [modifica, dati.movimenti, categorie, o])
  const invalido = (campo: ErroreFoglio['campo']) => (errore?.campo === campo ? { 'aria-invalid': true, 'aria-describedby': 'mov-err' } : {})
  const altro = v.tipo !== 'uscita' && v.tipo !== 'entrata'
  return (
    <form id={ID_FORM} className="oggi-form" onSubmit={onInvio} noValidate>
      <label className="importo-eroe"><span className="sr-only">Importo in euro</span>
        <input id="mov-importo" {...(!modifica && { 'data-autofocus': true })} inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="0,00" value={v.importo}
          onFocus={(e) => e.target.select()} onChange={(e) => onCambia({ importo: e.target.value })} {...invalido('importo')} />
        <span aria-hidden="true">€</span>
      </label>
      {errore && <p id="mov-err" className="err" role="alert">{errore.testo}</p>}
      <Segmenti<Tipo | 'altro'> etichetta="Tipo" valori={[['uscita', 'Uscita'], ['entrata', 'Entrata'], ['altro', 'Altro tipo']]} valore={altro ? 'altro' : v.tipo}
        onCambia={(t) => onCambia({ tipo: t === 'altro' ? 'da_dare' : t })} />
      {altro && <Scelta etichetta="Altro tipo" valori={['da_dare', 'investimento']} testo={(t) => TIPO_LABEL[t]} valore={v.tipo} onCambia={(tipo) => onCambia({ tipo })} />}
      {modifica && v.tipo === 'da_dare' && (
        <label className="oggi-saldato"><input type="checkbox" checked={v.chiuso} onChange={(e) => onCambia({ chiuso: e.target.checked })} />Saldato</label>
      )}
      <fieldset>
        <legend>Categoria <span aria-live="polite">{proposta && `· ${v.categoria}, proposta dalla nota`}</span></legend>
        <div className="oggi-categorie">
          {[...new Set([...categorie.map((c) => c.nome), v.categoria])].map((c) => (
            <label key={c} className="chip">
              <input type="radio" name="mov-categoria" className="sr-only" checked={c === v.categoria}
                // un tocco sulla categoria già proposta la conferma: un radio già scelto non manda "change"
                onClick={() => onCambia({ categoria: c })} onChange={() => onCambia({ categoria: c })} />
              <span><IconaCategoria nome={c} />{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {pronte.length > 0 && (
        <div className="oggi-frequenti" role="group" aria-label="Spese frequenti: riempiono il foglio">
          {pronte.map((p) => (
            <button key={`${p.nota}|${p.metodo}`} type="button" className="chip" onClick={() => onCambia({ ...p, importo: importoTesto(p.importo) })}>
              {p.nota} {euro(p.importo)}
            </button>
          ))}
        </div>
      )}
      <label>Nota<input value={v.nota} enterKeyHint="done" autoComplete="off" onChange={(e) => onCambia({ nota: e.target.value })} placeholder="es. caffè" /></label>
      <Scelta etichetta="Metodo" valori={[...new Set([...metodi, v.metodo])]} testo={(m) => m} valore={v.metodo} onCambia={(metodo) => onCambia({ metodo })} />
      <Scelta etichetta="Data" valori={[o, addGiorni(o, -1)]} testo={(d) => (d === o ? 'Oggi' : 'Ieri')} valore={v.data} onCambia={(data) => onCambia({ data })}>
        <input id="mov-data" type="date" aria-label="Altra data" value={v.data} onChange={(e) => onCambia({ data: e.target.value })} {...invalido('data')} />
      </Scelta>
    </form>
  )
}

function Scelta<T extends string>({ etichetta, valori, testo, valore, onCambia, children }: { etichetta: string; valori: T[]; testo: (v: T) => string; valore: T; onCambia: (v: T) => void; children?: React.ReactNode }) {
  return (
    <fieldset>
      <legend>{etichetta}</legend>
      <div className="chips">
        {valori.map((x) => (
          <label key={x} className="chip">
            <input type="radio" name={`mov-${etichetta}`} className="sr-only" checked={x === valore} onChange={() => onCambia(x)} />
            <span>{testo(x)}</span>
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  )
}
