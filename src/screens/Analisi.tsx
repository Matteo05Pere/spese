import { useState } from 'react'
import { intervallo, type TipoPeriodo } from '../analisi'
import { filtra, giorniAZero, mediaGiornaliera, perCategoria, perGiorno, perMese, topSpese, totali } from '../calc'
import { Barre } from '../components/Grafici'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { oggi } from '../date'
import { euro, meseBreve } from '../format'
import { useStato } from '../stato'
import { useStore } from '../store'

export function Analisi() {
  const { dati } = useStore()
  const { periodo, setPeriodo } = useStato()
  const { tipo: per, mese: m } = periodo
  const [aTesto, setATesto] = useState(String(periodo.anno)) // si applica solo con 4 cifre, così il campo si può svuotare
  const { da, a: al } = intervallo(periodo, oggi(), dati.movimenti)
  const movs = filtra(dati.movimenti, { da, a: al })
  const t = totali(movs)
  // media e giorni a zero contano solo fino a oggi: i giorni futuri non sono "a zero"
  const alOggi = al > oggi() ? oggi() : al
  const fino = filtra(movs, { a: alOggi })
  const cat = perCategoria(movs)
  const gruppi = per === 'mese' ? perGiorno(movs) : perMese(movs)
  const andamento = Object.keys(gruppi).sort().map((k) => {
    const x = totali(gruppi[k])
    return { label: per === 'mese' ? k.slice(8) : meseBreve(k), valori: [{ v: x.entrate, cls: 'b-in' }, { v: x.uscite, cls: 'b-out' }], testo: euro(x.saldo) }
  })
  return (
    <>
      <div className="card form">
        <label>Periodo<select value={per} onChange={(e) => setPeriodo({ ...periodo, tipo: e.target.value as TipoPeriodo })}><option value="mese">Mese</option><option value="anno">Anno</option><option value="tutto">Tutto</option></select></label>
        {per === 'mese' && <label>Mese<input type="month" value={m} onChange={(e) => e.target.value && setPeriodo({ ...periodo, mese: e.target.value })} /></label>}
        {per === 'anno' && <label>Anno<input inputMode="numeric" value={aTesto} onChange={(e) => (setATesto(e.target.value), /^\d{4}$/.test(e.target.value) && setPeriodo({ ...periodo, anno: +e.target.value }))} /></label>}
      </div>
      <RiquadroTotali t={t} />
      <section className="card tot">
        <span>Media giornaliera <b>{euro(mediaGiornaliera(fino, da, alOggi))}</b></span>
        <span>Giorni a zero spese <b>{giorniAZero(fino, da, alOggi)}</b></span>
      </section>
      <div className="affiancati">
        <section>
          <h3>Spese per categoria</h3>
          <Barre righe={cat.map((c) => ({ label: c.categoria, valori: [{ v: c.totale, cls: 'b-out' }], testo: `${euro(c.totale)} · ${Math.round((c.totale / (t.uscite || 1)) * 100)}%` }))} />
        </section>
        <section>
          <h3>Andamento ({per === 'mese' ? 'per giorno' : 'per mese'}: entrate verdi, uscite rosse, saldo a destra)</h3>
          <Barre righe={andamento} />
        </section>
        <section>
          <h3>Contanti contro carta (uscite)</h3>
          <Barre righe={Object.entries(t.perMetodo).map(([k, v]) => ({ label: k, valori: [{ v: v.uscite, cls: 'b-out' }], testo: euro(v.uscite) }))} />
        </section>
        <section>
          <h3>Le 10 spese più alte</h3>
          <ListaMovimenti movs={topSpese(movs, 10)} mostraData />
        </section>
      </div>
    </>
  )
}
