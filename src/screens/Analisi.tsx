import { useEffect, useRef, useState } from 'react'
import { categorieConDelta, intervallo, nomeConfronto, percento, periodoPrecedente, primaData, serieCumulata, spostaPeriodo, statistiche, stimaFineMese, testoIntervallo, serieMensile, variazione, type Periodo, type TipoPeriodo } from '../analisi'
import { statoBudget, type StatoBudget, type VoceBudget } from '../budget'
import { filtra, topSpese, totali } from '../calc'
import { coloreCategoria } from '../categorie-stile'
import { Barra, Barre, BarraDivisa, LineaCumulata } from '../components/Grafici'
import { IconaCategoria } from '../components/IconaCategoria'
import { Icona, Portafoglio } from '../components/Icone'
import { addGiorni, dataValida, giorniTra, oggi } from '../date'
import { dataBreve, euro, meseBreve } from '../format'
import { useStato } from '../stato'
import { Segmenti } from '../components/Segmenti'
import { useStore } from '../store'

const CHIP: [TipoPeriodo, string][] = [
  ['settimana', 'Settimana'],
  ['mese', 'Mese'],
  ['mese-scorso', 'Mese scorso'],
  ['ultimi-30', '30 giorni'],
  ['anno', 'Anno'],
  ['tutto', 'Tutto'],
  ['personalizzato', 'Date…'],
]
const PRIME = 6 // categorie visibili subito
const PRIME_SPESE = 5
const maiuscola = (s: string) => s[0].toUpperCase() + s.slice(1)

type Variazione = ReturnType<typeof variazione>
/** "▲ 12% in più": la direzione è sempre anche scritta. In euro quando la percentuale non dice nulla. */
function testoVariazione({ delta, perc }: Variazione) {
  if (!delta) return '= come prima'
  const quanto = perc === null || Math.abs(perc) > 999 ? euro(Math.abs(delta)) : percento(Math.abs(perc) || 0.5)
  return `${delta > 0 ? '▲' : '▼'} ${quanto} in ${delta > 0 ? 'più' : 'meno'}`
}

/** Tiene il testo mentre si scrive la data e la applica solo quando è completa e sensata. */
function CampoData({ nome, valore, onCambia }: { nome: string; valore: string; onCambia(v: string): void }) {
  const [testo, setTesto] = useState<string | null>(null)
  const cambia = (v: string) => {
    setTesto(v)
    if (dataValida(v) && v >= '1970') onCambia(v)
  }
  return <label>{nome}<input type="date" value={testo ?? valore} onChange={(e) => cambia(e.target.value)} onBlur={() => setTesto(null)} /></label>
}

const restaDi = (b: VoceBudget) => (b.stato === 'superato' ? { testo: 'Superato di', v: b.speso - b.limite } : { testo: 'Restano', v: b.limite - b.speso })

/** Pillole del periodo: una riga sola che scorre; quella scelta resta sempre in vista. */
function Pillole({ scelta, onScegli }: { scelta: TipoPeriodo | null; onScegli(t: TipoPeriodo): void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current!.querySelector('input:checked')?.parentElement!.scrollIntoView({ inline: 'center', block: 'nearest' }) // fra graffe: in Chrome recente restituisce una promessa, che React prenderebbe per la pulizia
  }, [scelta])
  return (
    <div ref={ref} className="ana-periodi" role="radiogroup" aria-label="Periodo">
      {CHIP.map(([tipo, nome]) => (
        <label key={tipo} className="chip"><input type="radio" name="ana-periodo" className="sr-only" checked={scelta === tipo} onChange={() => onScegli(tipo)} /><span>{nome}</span></label>
      ))}
    </div>
  )
}

function Budget({ nome, budget: { totale, categorie }, inCorso }: { nome: string; budget: StatoBudget; inCorso: boolean }) {
  return (
    <section>
      <header className="titolo-sezione"><h3>Budget di {nome}</h3></header>
      <div className="riquadro">
        {totale && (
          <div className={`ana-budget ana-${totale.stato}`}>
            <p className="ana-budget-testa"><small>{restaDi(totale).testo}</small> <b>{euro(restaDi(totale).v)}</b>{totale.stato === 'attenzione' && <span className="pill">Quasi finito</span>}</p>
            <Barra quota={totale.perc} />
            <p className="ana-sotto"><span>{euro(totale.speso)} di {euro(totale.limite)}</span> <span>{totale.perc}%</span></p>
            {inCorso && totale.quotaGiorno > 0 && <p>Puoi ancora spendere <strong>{euro(totale.quotaGiorno)}</strong> al giorno</p>}
          </div>
        )}
        <ul className="lista">
          {categorie.map((c) => (
            <li key={c.categoria}>
              <div className="riga">
                <IconaCategoria nome={c.categoria} />
                <span className={`riga-corpo ana-${c.stato}`}>
                  <span className="riga-testo">{c.categoria}</span>{' '}
                  <span className="ana-resta">{restaDi(c).testo.toLowerCase()} <b>{euro(restaDi(c).v)}</b></span>
                  <Barra quota={c.perc} />
                  <span className="ana-sotto"><span>{euro(c.speso)} di {euro(c.limite)}</span> <span>{c.stato === 'attenzione' && 'quasi finito, '}{c.perc}%</span></span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Ultima riga di un elenco accorciato. */
const Altre = ({ aperte, n, onClick }: { aperte: boolean; n: number; onClick(): void }) => (
  <button className="ana-altre" aria-expanded={aperte} onClick={onClick}>{aperte ? 'Mostra meno' : `Mostra tutte (${n})`}<Icona nome="giu" dim={16} /></button>
)

export function Analisi() {
  const { dati } = useStore()
  const { periodo, setPeriodo, setFiltro, vai, apriFoglio } = useStato()
  const [tutte, setTutte] = useState(false)
  const [tutteSpese, setTutteSpese] = useState(false)
  const tuttiMov = dati.movimenti
  const g = oggi()
  const mese = g.slice(0, 7)

  const { da, a } = intervallo(periodo, g, tuttiMov)
  const invertite = da > a
  const movs = filtra(tuttiMov, { da, a })
  const t = totali(movs)
  const nomePeriodo = periodo.tipo === 'tutto' ? 'Tutto' : testoIntervallo(da, a, g)

  // Confronto: a pari giorno se il periodo è in corso, e solo se nel periodo prima l'app era già in uso
  const primo = primaData(tuttiMov)
  const prec = periodoPrecedente(periodo, g)
  const conPrec = !!prec && !!primo && prec.a >= primo
  const pari = filtra(movs, { a: g })
  const precMovs = conPrec ? filtra(tuttiMov, { da: prec.da, a: prec.a }) : null
  const [tp, tx] = [totali(pari), precMovs && totali(precMovs)]
  const futuri = movs.length - pari.length

  // Limiti delle frecce: fin dove ci sono dati, e comunque fino a oggi
  const ultimo = tuttiMov.reduce((r, m) => (m.data > r ? m.data : r), g)
  const indietro = spostaPeriodo(periodo, -1, g)
  const avanti = spostaPeriodo(periodo, 1, g)
  const puoIndietro = !!indietro && !!primo && intervallo(indietro, g, []).a >= primo
  const puoAvanti = !!avanti && intervallo(avanti, g, []).da <= ultimo

  const eMese = periodo.tipo === 'mese' || periodo.tipo === 'mese-scorso'
  const meseScelto = da.slice(0, 7)
  const s = statistiche(tuttiMov, da, a, g)
  const stima = eMese ? stimaFineMese(tuttiMov, meseScelto, g) : null
  const budget = eMese ? statoBudget(tuttiMov, dati.impostazioni, meseScelto, g) : null

  const meseScorso = intervallo({ ...periodo, tipo: 'mese-scorso' }, g, []).da.slice(0, 7)
  const chip = periodo.tipo !== 'mese' || periodo.mese === mese ? periodo.tipo : periodo.mese === meseScorso ? 'mese-scorso' : null
  const scegli = (tipo: TipoPeriodo) => setPeriodo({ ...periodo, tipo, mese, anno: +g.slice(0, 4), ...(tipo === 'personalizzato' && { da, a: da <= g && a > g ? g : a }) })

  const cat = categorieConDelta(movs, pari, precMovs)
  const perMetodo = Object.entries(t.perMetodo).filter(([, v]) => v.uscite > 0).map(([nome, v]) => ({ nome, v: v.uscite }))
  const ordineMetodo = (n: string) => (dati.impostazioni.metodi.indexOf(n) + 1 || Infinity)
  perMetodo.sort((x, y) => ordineMetodo(x.nome) - ordineMetodo(y.nome))

  const top = topSpese(movs, 10)
  const comePaghi = t.uscite > 0 && (
    <section>
      <header className="titolo-sezione"><h3>Come paghi</h3></header>
      <div className="card ana-paghi"><BarraDivisa parti={perMetodo} /></div>
    </section>
  )
  const note = [
    prec && !conPrec && `Nessun dato per ${testoIntervallo(prec.da, prec.a, g)}: confronto non disponibile`,
    conPrec && primo > prec.da && `Confronto parziale: i dati iniziano il ${testoIntervallo(primo, primo, g)}`,
    futuri > 0 && `Compresi ${futuri === 1 ? 'un movimento' : `${futuri} movimenti`} con data futura`,
    s && s.da > da && `Media e giorni contati dal ${testoIntervallo(s.da, s.da, g)}, primo giorno con dati`,
    t.investimenti > 0 && `A parte: investimenti ${euro(t.investimenti)}`,
    t.daDare > 0 && `A parte: da dare ${euro(t.daDare)}`,
    t.daAvere > 0 && `A parte: da avere ${euro(t.daAvere)}`,
  ].filter((x) => typeof x === 'string')

  return (
    <>
      <Pillole scelta={chip} onScegli={scegli} />
      {periodo.tipo === 'personalizzato' && (
        <div className="card ana-date">
          <CampoData nome="Dal" valore={da} onCambia={(v) => setPeriodo({ ...periodo, da: v })} />
          <CampoData nome="Al" valore={a} onCambia={(v) => setPeriodo({ ...periodo, a: v })} />
          {invertite && <p className="err" role="alert">La data finale viene prima di quella iniziale.</p>}
        </div>
      )}
      {!invertite && (
        <div className="ana-frecce">
          <h2 aria-live="polite">{nomePeriodo}</h2>
          {indietro && <button className="icona" aria-label="Periodo precedente" aria-disabled={!puoIndietro} onClick={() => puoIndietro && setPeriodo(indietro)}><Icona nome="sinistra" /></button>}
          {avanti && <button className="icona" aria-label="Periodo successivo" aria-disabled={!puoAvanti} onClick={() => puoAvanti && setPeriodo(avanti)}><Icona nome="destra" /></button>}
        </div>
      )}

      {!invertite && !movs.length && <Vuoto nome={nomePeriodo} />}

      <div className="affiancati">
        {movs.length > 0 && (
          <section className="card-eroe ana-eroe" aria-label="Riepilogo">
            <p><small>Uscite</small> <b className="num-eroe">{euro(t.uscite)}</b></p>
            {tx && <p className="ana-confronto"><span className="pill">{testoVariazione(variazione(tp.uscite, tx.uscite))}</span> <small>vs {nomeConfronto(periodo, prec!, g)}</small></p>}
            {t.uscite > 0 && !lungoPeriodo(periodo, da, a) && <Andamento periodo={periodo} da={da} a={a} oggi={g} />}
            <div className="ana-secondari">
              <span><small>Entrate</small> <b>{euro(t.entrate)}</b></span> <span><small>Saldo</small> <b>{euro(t.saldo)}</b></span>
            </div>
          </section>
        )}
        <div>
          {movs.length > 0 && (s || note.length > 0) && (
            <section className="card ana-ritmo" aria-label="Ritmo di spesa">
              {s && (
                <dl>
                  <div><dt>Media al giorno</dt><dd>{euro(s.media)}</dd></div>
                  <div><dt>Giorni senza spese</dt><dd>{s.aZero} <small>su {s.giorni}</small></dd></div>
                  {!!stima && <div><dt>Stima di fine mese</dt><dd>{euro(Math.round(stima / 100) * 100).replace(',00', '')}</dd></div>}
                </dl>
              )}
              {note.map((n) => <p key={n}>{n}</p>)}
            </section>
          )}
          {budget && (budget.totale || budget.categorie.length > 0 ? (
            <Budget nome={nomePeriodo} budget={budget} inCorso={meseScelto === mese} />
          ) : (
            <button className="card ana-invito" onClick={() => vai('Impostazioni')}><span className="tondo"><Icona nome="obiettivo" dim={20} /></span><span>Imposta un budget</span><Icona nome="destra" dim={18} /></button>
          ))}
          {!budget && comePaghi}
        </div>
      </div>

      {!invertite && lungoPeriodo(periodo, da, a) && <GraficoMesi da={da} a={a} oggi={g} />}

      {movs.length > 0 && t.uscite === 0 && <p className="vuoto">Nessuna spesa in questo periodo.</p>}
      {t.uscite > 0 && (
        <div className="affiancati">
          <section>
            <header className="titolo-sezione"><h3>Dove vanno i soldi</h3></header>
            <div className="riquadro">
              <ul className="lista">
                {(tutte ? cat : cat.slice(0, PRIME)).map((c) => (
                  <li key={c.categoria}>
                    <button className="riga" onClick={() => (setFiltro({ da, a, categoria: c.categoria }), vai('Movimenti'))}>
                      <IconaCategoria nome={c.categoria} />
                      <span className="riga-corpo">
                        <span className="riga-testo">{c.categoria}</span> <b className="importo">−{euro(c.totale)}</b>
                        <Barra quota={(c.totale / cat[0].totale) * 100} cls="colore-cat" style={coloreCategoria(c.categoria)} />
                        <span className="ana-sotto"><span>{percento(c.perc)} delle uscite</span> {c.v && <span>{testoVariazione(c.v)}</span>}<span className="sr-only">Vedi i movimenti</span></span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {cat.length > PRIME && <Altre aperte={tutte} n={cat.length} onClick={() => setTutte(!tutte)} />}
            </div>
          </section>
          <div>
            {budget && comePaghi}
            <section>
              <header className="titolo-sezione"><h3>{top.length > 1 ? `Le ${top.length} spese più alte` : 'La spesa più alta'}</h3></header>
              <div className="riquadro">
                <ul className="lista">
                  {(tutteSpese ? top : top.slice(0, PRIME_SPESE)).map((m) => (
                    <li key={m.id}>
                      <button className="riga" aria-haspopup="dialog" onClick={() => apriFoglio(m)}>
                        <IconaCategoria nome={m.categoria} />
                        <span className="riga-corpo">
                          <span className="riga-testo">{m.nota || m.categoria} <small>{[dataBreve(m.data), m.nota && m.categoria].filter(Boolean).join(' · ')}</small></span> <b className="importo">−{euro(m.importo)}</b>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {top.length > PRIME_SPESE && <Altre aperte={tutteSpese} n={top.length} onClick={() => setTutteSpese(!tutteSpese)} />}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  )
}

/** Periodo senza movimenti: un solo messaggio e, se altrove ci sono dati, il modo di arrivarci. */
function Vuoto({ nome }: { nome: string }) {
  const { dati } = useStore()
  const { periodo, setPeriodo, apriFoglio } = useStato()
  const ultimo = dati.movimenti.reduce((r, m) => (m.data > r ? m.data : r), '')
  if (!ultimo)
    return (
      <div className="card stato-vuoto">
        <Portafoglio />
        <p><b>Ancora nessun movimento</b></p>
        <p>Dopo le prime spese qui vedi dove vanno i soldi.</p>
        <button onClick={() => apriFoglio()}>Aggiungi il primo</button>
      </div>
    )
  return (
    <div className="card stato-vuoto">
      <Portafoglio />
      <p><b>Nessun movimento</b></p>
      <p>Periodo scelto: {nome}.</p>
      <button className="sec" onClick={() => setPeriodo({ ...periodo, tipo: 'mese', mese: ultimo.slice(0, 7) })}>Vai a {testoIntervallo(`${ultimo.slice(0, 7)}-01`, intervallo({ ...periodo, tipo: 'mese', mese: ultimo.slice(0, 7) }, ultimo, []).a, oggi())}</button>
    </div>
  )
}

/** Linea cumulata contro il periodo prima, per periodi fino a tre mesi. */
function Andamento({ periodo, da, a, oggi: g }: { periodo: Periodo; da: string; a: string; oggi: string }) {
  const { dati: { movimenti } } = useStore()
  const primo = primaData(movimenti)!
  const n = giorniTra(da, a)
  const prec = periodoPrecedente(periodo, g)
  const fine = da <= g && g < a ? g : a
  const eMese = periodo.tipo === 'mese' || periodo.tipo === 'mese-scorso'
  const lungo = prec ? Math.max(n, giorniTra(prec.da, prec.fine)) : n
  const cumPrima = prec && prec.fine >= primo ? serieCumulata(movimenti, prec.da, prec.fine) : null
  const nomePrima = prec && maiuscola(testoIntervallo(prec.da, prec.fine, g))
  const giorni = Array.from({ length: lungo }, (_, i) => (eMese ? String(i + 1) : testoIntervallo(addGiorni(da, i), addGiorni(da, i), g)))
  return (
    <section>
      <h3>Spesa accumulata giorno per giorno</h3>
      <LineaCumulata
        giorni={giorni}
        ora={{ nome: maiuscola(testoIntervallo(da, fine, g)), valori: serieCumulata(movimenti, da, fine) }}
        prima={cumPrima && (fine < a ? { nome: `${nomePrima}, a pari giorno`, valori: cumPrima, totale: cumPrima[Math.min(giorniTra(da, fine), cumPrima.length) - 1] } : { nome: nomePrima!, valori: cumPrima })}
      />
    </section>
  )
}

/** Anno, tutto e periodi oltre tre mesi vanno nel grafico per mese. */
const lungoPeriodo = (p: Periodo, da: string, a: string) => p.tipo === 'anno' || p.tipo === 'tutto' || giorniTra(da, a) > 92

const VISTE = [['uscita', 'Uscite'], ['entrata', 'Entrate'], ['confronto', 'Confronto'], ['investimento', 'Investiti']] as const
const NOMI = { uscita: 'Uscite', entrata: 'Entrate', investimento: 'Investiti' } as const

/** Barre per mese (per anno oltre i 24 mesi), filtrabili per tipo, categoria e metodo. */
function GraficoMesi({ da, a, oggi: g }: { da: string; a: string; oggi: string }) {
  const { dati: { movimenti } } = useStore()
  const [vista, setVista] = useState<(typeof VISTE)[number][0]>('uscita')
  const [categoria, setCategoria] = useState('')
  const [metodo, setMetodo] = useState('')
  const nelPeriodo = filtra(movimenti, { da, a })
  if (!nelPeriodo.length) return null
  // niente mesi vuoti prima dei primi dati o dopo oggi (salvo movimenti con data futura)
  const primo = primaData(movimenti)!
  const fine = nelPeriodo.reduce((r, m) => (m.data > r ? m.data : r), g < a ? g : a)
  const tipi = vista === 'confronto' ? (['entrata', 'uscita'] as const) : ([vista] as const)
  const serie = tipi.map((tipo) => serieMensile(movimenti, da > primo ? da : primo, fine, { tipo, categoria, metodo }))
  const somme = serie.map((x) => x.reduce((s, m) => s + m.v, 0))
  const perAnno = serie[0][0].chiave.length === 4
  const cls = (i: number) => (tipi[i] === 'entrata' ? 'b-in' : 'b-out')
  const scelta = (nome: string, k: 'categoria' | 'metodo', valore: string, onCambia: (v: string) => void, tutte: string) => (
    <label>{nome}
      <select value={valore} onChange={(e) => onCambia(e.target.value)}>
        <option value="">{tutte}</option>
        {/* la voce scelta resta in elenco anche se nel nuovo periodo non c'è */}
        {[...new Set([...nelPeriodo.map((m) => m[k]), ...(valore ? [valore] : [])])].sort((x, y) => x.localeCompare(y, 'it')).map((v) => <option key={v}>{v}</option>)}
      </select>
    </label>
  )
  return (
    <section>
      <header className="titolo-sezione"><h3>Grafico per {perAnno ? 'anno' : 'mese'}</h3></header>
      <div className="card ana-mesi">
        <Segmenti etichetta="Cosa mostrare" valori={VISTE} valore={vista} onCambia={setVista} />
        <div className="ana-filtri">
          {scelta('Categoria', 'categoria', categoria, setCategoria, 'Tutte')}
          {scelta('Metodo', 'metodo', metodo, setMetodo, 'Tutti')}
        </div>
        <p className="ana-totali" aria-live="polite">
          {tipi.map((t, i) => <span key={t}>{vista === 'confronto' && <i className={cls(i)} aria-hidden="true" />}{NOMI[t]} <b>{euro(somme[i])}</b></span>)}
          {vista === 'confronto' ? <span>Saldo <b>{euro(somme[0] - somme[1])}</b></span> : !perAnno && <span>Media al mese <b>{euro(Math.round(somme[0] / serie[0].length))}</b></span>}
        </p>
        <Barre righe={serie[0].map((m, r) => ({
          label: perAnno ? m.chiave : maiuscola(meseBreve(m.chiave, g)),
          valori: serie.map((x, i) => ({ v: x[r].v, cls: cls(i) })),
          testo: serie.map((x, i) => <span key={i}>{vista === 'confronto' && <span className="sr-only">{NOMI[tipi[i]]} </span>}{euro(x[r].v)}</span>),
        }))} />
      </div>
    </section>
  )
}
