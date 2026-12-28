import { useEffect, useRef, useState } from 'react'
import { leggiBozza, scriviBozza } from '../bozze'
import { euro, quanti } from '../format'
import { uid, useStore } from '../store'
import { estraiSpese, speseNuove } from '../voce'
import type { Bozza } from '../parse'
import { Icona } from './Icone'
import { Microfono } from './Microfono'
import { useToast } from './Toast'

/** Va usata con key={giorno}: ogni giorno ha il suo testo. */
export function NotaGiorno({ giorno }: { giorno: string }) {
  const { dati, nota, trasforma } = useStore()
  const { mostra } = useToast()
  const inDb = dati.note[giorno] ?? ''
  const [t, setT] = useState(() => leggiBozza(giorno)?.testo ?? inDb)
  // base = il testo salvato da cui si è partiti: se nel DB ce n'è un altro, l'ha scritto un'altra scheda
  const [u] = useState(() => ({ t, base: leggiBozza(giorno)?.base ?? inDb, inCorso: false, montata: true, nota }))
  u.nota = nota

  const [parziale, setParziale] = useState<string | null>(null) // quello che si sta dettando
  const scrivi = (testo: string) => {
    u.t = testo
    setT(testo)
    scriviBozza(giorno, testo.trim() === u.base ? null : { testo, base: u.base })
  }
  // salva dopo mezzo secondo senza scrivere, e subito se l'app va in background o il giorno cambia
  const salva = async () => {
    const n = u.t.trim()
    if (u.inCorso || n === u.base) return
    if (!u.montata && leggiBozza(giorno)?.testo !== u.t) return // superata da un testo più recente o da un ripristino
    u.inCorso = true
    const salvata = await u.nota(giorno, n, u.base)
    u.inCorso = false
    if (salvata === null) return void setTimeout(salva, 5000) // anche se intanto si è cambiata sezione
    if (u.t.trim() !== n) {
      // si è scritto ancora durante il salvataggio
      u.base = n
      if (u.montata) scriviBozza(giorno, { testo: u.t, base: n })
      return salva()
    }
    u.base = salvata
    if (u.montata || leggiBozza(giorno)?.testo === u.t) scriviBozza(giorno, null)
    if (salvata === n) return
    u.t = salvata
    setT(salvata)
    mostra({ testo: 'Nota cambiata anche in un’altra scheda: ho tenuto entrambi i testi' })
  }
  // le date dette ("ieri") partono dal giorno della nota
  const leggi = (testo: string) => estraiSpese(testo, dati.impostazioni, giorno, giorno, dati.movimenti)
  const daAggiungere = speseNuove(leggi(t).spese, dati.movimenti)
  const inserendo = useRef(false)
  const inserisci = async (spese: Bozza[], saltate = 0) => {
    const nonInserite = saltate ? `${quanti(saltate, 'importo lasciato', 'importi lasciati')} solo nella nota (entrata o debito)` : ''
    if (!spese.length) return void (nonInserite && mostra({ testo: nonInserite, durata: 10000 }))
    if (inserendo.current) return
    inserendo.current = true
    const nuovi = spese.map((s) => ({ id: uid(), ...s }))
    const ok = await trasforma((d) => ({ ...d, movimenti: [...d.movimenti, ...nuovi] }))
    inserendo.current = false
    if (!ok) return mostra({ testo: 'Spese non salvate: il testo resta nella nota', durata: 10000 })
    const ids = new Set(nuovi.map((m) => m.id))
    mostra({
      testo: [`${quanti(nuovi.length, 'spesa aggiunta', 'spese aggiunte')}: ${nuovi.map((m) => `${euro(m.importo)} ${m.nota || m.categoria}`).join(', ')}`, nonInserite].filter(Boolean).join('. '),
      durata: 10000,
      azione: { etichetta: 'Annulla', onClick: () => void trasforma((d) => ({ ...d, movimenti: d.movimenti.filter((m) => !ids.has(m.id)) })) },
    })
  }
  const dettato = (testo: string) => {
    const prima = u.t.trim().replace(/[.\s]+$/, '')
    scrivi(prima ? `${prima}. ${testo}` : testo)
    void salva()
    const { spese, saltate } = leggi(testo)
    void inserisci(spese, saltate)
  }
  useEffect(() => {
    const id = setTimeout(salva, 500)
    return () => clearTimeout(id)
  }, [t])
  useEffect(() => {
    // cambiata altrove: si mostra subito, ma solo se qui non si sta scrivendo
    if (u.inCorso || u.t.trim() !== u.base) return
    u.base = inDb
    if (u.t.trim() !== inDb) (u.t = inDb), setT(inDb)
  }, [inDb])
  useEffect(() => {
    u.montata = true
    const nascosta = () => document.visibilityState === 'hidden' && salva()
    document.addEventListener('visibilitychange', nascosta)
    window.addEventListener('pagehide', salva)
    return () => {
      document.removeEventListener('visibilitychange', nascosta)
      window.removeEventListener('pagehide', salva)
      void salva()
      u.montata = false
    }
  }, [])
  return (
    <div className="card oggi-nota">
      <div className="oggi-nota-testa">
        <span className="tondo"><Icona nome="matita" dim={18} /></span>
        <label htmlFor="nota-giorno">Nota del giorno</label>
        {(t.trim() || inDb) && <span>{t.trim() === inDb ? 'Salvata' : 'Salvataggio…'}</span>}
        <Microfono onTesto={dettato} onParziale={setParziale} />
      </div>
      <textarea id="nota-giorno" rows={1} value={t} onChange={(e) => scrivi(e.target.value)} onBlur={salva} placeholder="Cosa hai fatto, a grandi linee…" />
      {parziale !== null && <p className="anteprima">{parziale || 'Ti ascolto…'}</p>}
      {daAggiungere.length > 0 && (
        <button type="button" className="sec oggi-spese" onClick={() => inserisci(daAggiungere)}>
          Aggiungi {quanti(daAggiungere.length, 'spesa', 'spese')} · {euro(daAggiungere.reduce((s, m) => s + m.importo, 0))}
        </button>
      )}
    </div>
  )
}
