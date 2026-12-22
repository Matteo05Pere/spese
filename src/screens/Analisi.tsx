import { useState } from 'react'
import { categorieConDelta, intervallo, nomeConfronto, percento, periodoPrecedente, primaData, serieCumulata, spostaPeriodo, statistiche, stimaFineMese, testoConfronto, testoIntervallo, uscitePerMese, variazione, type Periodo, type TipoPeriodo } from '../analisi'
import { statoBudget, type VoceBudget } from '../budget'
import { filtra, topSpese, totali } from '../calc'
import { stileCategoria } from '../categorie-stile'
import { Barre, BarraDivisa, BarraVoce, LineaCumulata } from '../components/Grafici'
import { Icona } from '../components/Icone'
import { ListaMovimenti } from '../components/ListaMovimenti'
import { addGiorni, dataValida, giorniTra, oggi } from '../date'
import { euro, meseBreve } from '../format'
import { useStato } from '../stato'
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
const PRIME = 6
const maiuscola = (s: string) => s[0].toUpperCase() + s.slice(1)

type Variazione = ReturnType<typeof variazione>
/** "▲ 12% in più": la direzione è sempre anche scritta. In euro quando la percentuale non dice nulla. */
function testoVariazione({ delta, perc }: Variazione) {
  if (!delta) return '= come prima'
  const quanto = perc === null || Math.abs(perc) > 999 ? euro(Math.abs(delta)) : percento(Math.abs(perc) || 0.5)
  return `${delta > 0 ? '▲' : '▼'} ${quanto} in ${delta > 0 ? 'più' : 'meno'}`
}

function Numero({ nome, valore, cls, v }: { nome: string; valore: number; cls?: string; v: Variazione | null | false }) {
  return <div><span>{nome}</span><b className={cls}>{euro(valore)}</b>{v && <small>{testoVariazione(v)}</small>}</div>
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

function VoceDiBudget({ nome, b, nota }: { nome: string; b: VoceBudget; nota?: string }) {
  const avviso = { ok: '', attenzione: 'Quasi finito', superato: `Superato di ${euro(b.speso - b.limite)}` }[b.stato]
  return (
    <BarraVoce
      titolo={nome}
      valore={`${euro(b.speso)} di ${euro(b.limite)}`}
      quota={b.perc}
      cls={`ana-${b.stato}`}
      sotto={<>{avviso && <b className={`ana-avviso-${b.stato}`}>⚠ {avviso}</b>}<span>{b.perc}%{b.speso <= b.limite && ` · restano ${euro(b.limite - b.speso)}`}{nota}</span></>}
    />
  )
}

export function Analisi() {
  const { dati } = useStore()
  const { periodo, setPeriodo, setFiltro, vai } = useStato()
  const [tutte, setTutte] = useState(false)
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

  return (
    <>
      <div className="chips" role="radiogroup" aria-label="Periodo">
        {CHIP.map(([tipo, nome]) => (
          <label key={tipo} className="chip"><input type="radio" name="ana-periodo" className="sr-only" checked={chip === tipo} onChange={() => scegli(tipo)} /><span>{nome}</span></label>
        ))}
      </div>
      {periodo.tipo === 'personalizzato' && (
        <div className="card form">
          <CampoData nome="Dal" valore={da} onCambia={(v) => setPeriodo({ ...periodo, da: v })} />
          <CampoData nome="Al" valore={a} onCambia={(v) => setPeriodo({ ...periodo, a: v })} />
          {invertite && <p className="err" role="alert">La data finale viene prima di quella iniziale.</p>}
        </div>
      )}
      {!invertite && (
        <div className="frecce ana-frecce">
          {indietro && <button className="icona" aria-label="Periodo precedente" aria-disabled={!puoIndietro} onClick={() => puoIndietro && setPeriodo(indietro)}><Icona nome="sinistra" /></button>}
          <h2 aria-live="polite">{nomePeriodo}</h2>
          {avanti && <button className="icona" aria-label="Periodo successivo" aria-disabled={!puoAvanti} onClick={() => puoAvanti && setPeriodo(avanti)}><Icona nome="destra" /></button>}
        </div>
      )}

      {!invertite && !movs.length && <Vuoto nome={nomePeriodo} />}

      {movs.length > 0 && (
        <section className="card" aria-label="Riepilogo">
          <div className="ana-numeri">
            <Numero nome="Uscite" valore={t.uscite} cls="out" v={tx && variazione(tp.uscite, tx.uscite)} />
            <Numero nome="Entrate" valore={t.entrate} cls="in" v={tx && tp.entrate + tx.entrate > 0 && variazione(tp.entrate, tx.entrate)} />
            <Numero nome="Saldo" valore={t.saldo} v={tx && { ...variazione(tp.saldo, tx.saldo), perc: null }} />
          </div>
          {prec && (
            <p className="sub">
              {conPrec ? `Uscite ${testoConfronto(variazione(tp.uscite, tx!.uscite), nomeConfronto(periodo, prec, g))}` : `Nessun dato per ${testoIntervallo(prec.da, prec.a, g)}: confronto non disponibile`}
              {conPrec && primo > prec.da && `, ma i dati iniziano il ${testoIntervallo(primo, primo, g)}`}
            </p>
          )}
          {futuri > 0 && <p className="sub">Compresi {futuri === 1 ? 'un movimento' : `${futuri} movimenti`} con data futura</p>}
          {(t.investimenti > 0 || t.daDare > 0) && <p className="sub">A parte: {[t.investimenti > 0 && `investimenti ${euro(t.investimenti)}`, t.daDare > 0 && `da dare ${euro(t.daDare)}`].filter(Boolean).join(' · ')}</p>}
          {s && (
            <dl className="ana-dati">
              <div><dt>Media al giorno</dt><dd>{euro(s.media)}</dd></div>
              <div><dt>Giorni senza spese</dt><dd>{s.aZero} su {s.giorni}</dd></div>
              {!!stima && <div><dt>Stima di fine mese</dt><dd>circa {euro(Math.round(stima / 100) * 100)}</dd></div>}
            </dl>
          )}
          {s && s.da > da && <p className="sub">Media e giorni contati dal {testoIntervallo(s.da, s.da, g)}, primo giorno con dati</p>}
        </section>
      )}

      {budget && (budget.totale || budget.categorie.length > 0 ? (
        <section className="card">
          <h3>Budget di {nomePeriodo}</h3>
          {budget.totale && <VoceDiBudget nome="Totale" b={budget.totale} />}
          {budget.totale && meseScelto === mese && budget.totale.quotaGiorno > 0 && <p className="ana-quota">Puoi ancora spendere <b>{euro(budget.totale.quotaGiorno)}</b> al giorno</p>}
          {budget.categorie.map((c) => <VoceDiBudget key={c.categoria} nome={`${stileCategoria(c.categoria).emoji} ${c.categoria}`} b={c} />)}
        </section>
      ) : (
        <button className="link" onClick={() => vai('Impostazioni')}>Imposta un budget</button>
      ))}

      {movs.length > 0 && t.uscite === 0 && <p className="vuoto">Nessuna spesa in questo periodo.</p>}
      {t.uscite > 0 && (
        <div className="affiancati">
          <div>
            <section className="card">
              <h3>Dove vanno i soldi</h3>
              <ul className="ana-elenco">
                {(tutte ? cat : cat.slice(0, PRIME)).map((c) => (
                  <li key={c.categoria}>
                    <BarraVoce
                      titolo={<><span aria-hidden="true">{stileCategoria(c.categoria).emoji}</span> {c.categoria}</>}
                      valore={euro(c.totale)}
                      quota={(c.totale / cat[0].totale) * 100}
                      sotto={<><span>{percento(c.perc)} delle uscite</span>{c.v && <span>{testoVariazione(c.v)}</span>}<span className="sr-only">Vedi i movimenti</span></>}
                      onClick={() => (setFiltro({ da, a, categoria: c.categoria }), vai('Movimenti'))}
                    />
                  </li>
                ))}
              </ul>
              {cat.length > PRIME && <button className="link" aria-expanded={tutte} onClick={() => setTutte(!tutte)}>{tutte ? 'Mostra meno' : `Mostra tutte (${cat.length})`}</button>}
            </section>
            <section className="card">
              <h3>Come paghi</h3>
              <BarraDivisa parti={perMetodo} />
            </section>
          </div>
          <div>
            <Andamento periodo={periodo} da={da} a={a} oggi={g} />
            <section>
              <h3>Le 10 spese più alte</h3>
              <ListaMovimenti movs={topSpese(movs, 10)} mostraData />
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
      <div className="card vuoto">
        <p>Ancora nessun movimento.</p>
        <button onClick={() => apriFoglio()}>Aggiungi il primo</button>
      </div>
    )
  return (
    <div className="card vuoto">
      <p>Nessun movimento: {nome}.</p>
      <button className="sec" onClick={() => setPeriodo({ ...periodo, tipo: 'mese', mese: ultimo.slice(0, 7) })}>Vai a {testoIntervallo(`${ultimo.slice(0, 7)}-01`, intervallo({ ...periodo, tipo: 'mese', mese: ultimo.slice(0, 7) }, ultimo, []).a, oggi())}</button>
    </div>
  )
}

/** Fino a tre mesi: linea cumulata contro il periodo prima. Oltre (anno, tutto): barre per mese. */
function Andamento({ periodo, da, a, oggi: g }: { periodo: Periodo; da: string; a: string; oggi: string }) {
  const { dati: { movimenti } } = useStore()
  const primo = primaData(movimenti)!
  const n = giorniTra(da, a)
  if (periodo.tipo === 'anno' || periodo.tipo === 'tutto' || n > 92) {
    // niente mesi vuoti prima dei primi dati o dopo oggi (salvo movimenti con data futura)
    const ultimo = filtra(movimenti, { da, a }).reduce((r, m) => (m.data > r ? m.data : r), g < a ? g : a)
    const mesi = uscitePerMese(movimenti, da > primo ? da : primo, ultimo)
    const perAnno = mesi[0].chiave.length === 4
    return (
      <section className="card">
        <h3>Uscite per {perAnno ? 'anno' : 'mese'}</h3>
        <Barre righe={mesi.map((m) => ({ label: perAnno ? m.chiave : maiuscola(meseBreve(m.chiave, g)), valori: [{ v: m.uscite, cls: 'b-out' }], testo: euro(m.uscite) }))} />
      </section>
    )
  }
  const prec = periodoPrecedente(periodo, g)
  const fine = da <= g && g < a ? g : a
  const eMese = periodo.tipo === 'mese' || periodo.tipo === 'mese-scorso'
  const lungo = prec ? Math.max(n, giorniTra(prec.da, prec.fine)) : n
  const cumPrima = prec && prec.fine >= primo ? serieCumulata(movimenti, prec.da, prec.fine) : null
  const nomePrima = prec && maiuscola(testoIntervallo(prec.da, prec.fine, g))
  const giorni = Array.from({ length: lungo }, (_, i) => (eMese ? String(i + 1) : testoIntervallo(addGiorni(da, i), addGiorni(da, i), g)))
  return (
    <section className="card">
      <h3>Spesa accumulata giorno per giorno</h3>
      <LineaCumulata
        giorni={giorni}
        ora={{ nome: maiuscola(testoIntervallo(da, fine, g)), valori: serieCumulata(movimenti, da, fine) }}
        prima={cumPrima && (fine < a ? { nome: `${nomePrima}, a pari giorno`, valori: cumPrima, totale: cumPrima[Math.min(giorniTra(da, fine), cumPrima.length) - 1] } : { nome: nomePrima!, valori: cumPrima })}
      />
    </section>
  )
}
