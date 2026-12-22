import { perMese, totali } from '../calc'
import { Barre } from '../components/Grafici'
import { Icona } from '../components/Icone'
import { RiquadroTotali } from '../components/RiquadroTotali'
import { MESI_BREVI } from '../date'
import { euro } from '../format'
import { useStato } from '../stato'
import { useStore } from '../store'

export function AnnoVista() {
  const { dati } = useStore()
  const { anno, setAnno, setMese, setVista } = useStato()
  const movs = dati.movimenti.filter((m) => m.data.startsWith(String(anno)))
  const pm = perMese(movs)
  const righe = MESI_BREVI.map((nome, i) => {
    const k = `${anno}-${String(i + 1).padStart(2, '0')}`
    return { k, nome, t: totali(pm[k] ?? []) }
  })
  return (
    <>
      <div className="frecce">
        <button className="icona" aria-label="Anno precedente" onClick={() => setAnno(anno - 1)}><Icona nome="sinistra" /></button>
        <h2>{anno}</h2>
        <button className="icona" aria-label="Anno successivo" onClick={() => setAnno(anno + 1)}><Icona nome="destra" /></button>
      </div>
      <RiquadroTotali t={totali(movs)} />
      <div className="affiancati">
        <div className="scorri" tabIndex={0} role="region" aria-label="Tabella dei mesi">
          <table className="tab">
            <thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Saldo</th></tr></thead>
            <tbody>
              {righe.map((r) => (
                <tr key={r.k}>
                  <th scope="row"><button className="link" onClick={() => (setMese(r.k), setVista('mese'))}>{r.nome}</button></th>
                  <td className="in">{euro(r.t.entrate)}</td><td className="out">{euro(r.t.uscite)}</td><td>{euro(r.t.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section>
          <h3>Uscite per mese</h3>
          <Barre righe={righe.map((r) => ({ label: r.nome, valori: [{ v: r.t.uscite, cls: 'b-out' }], testo: euro(r.t.uscite) }))} />
        </section>
      </div>
    </>
  )
}
