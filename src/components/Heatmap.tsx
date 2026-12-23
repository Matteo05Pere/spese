import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { perGiorno, perMese, totali } from '../calc'
import { addGiorni, fmtData, giorniNelMese, MESI, oggi } from '../date'
import { euro, euroBreve } from '../format'
import type { Movimento } from '../types'

const GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']

/** 0 = nessuna spesa; 1..4 = quartile fra i giorni con spese del mese (`spese`). */
export const livello = (x: number, spese: number[]) =>
  x <= 0 ? 0 : 1 + Math.min(3, Math.floor((4 * spese.filter((s) => s < x).length) / spese.length))

/** Settimane da lunedì a domenica di un mese YYYY-MM; null = casella fuori dal mese. */
export function celleMese(mese: string): (string | null)[][] {
  const [y, m] = mese.split('-').map(Number)
  const vuoti = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const n = giorniNelMese(y, m)
  return Array.from({ length: Math.ceil((vuoti + n) / 7) }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const d = r * 7 + c - vuoti + 1
      return d < 1 || d > n ? null : fmtData(new Date(y, m - 1, d))
    }),
  )
}

/**
 * Variazione % delle uscite fra due periodi dati come prefisso di data ("2026-12" o "2026").
 * Se `periodo` è quello in corso, confronta entrambi solo fino al giorno di oggi. null = confronto impossibile.
 */
export function variazione(movs: Movimento[], periodo: string, prima: string, rif = oggi()): number | null {
  const n = periodo.length
  if (periodo > rif.slice(0, n)) return null
  const fino = rif.startsWith(periodo) ? rif.slice(n) : '-99'
  const uscite = (p: string) => totali(movs.filter((m) => m.data.startsWith(p) && m.data.slice(n) <= fino)).uscite
  const base = uscite(prima)
  return base > 0 ? Math.round(((uscite(periodo) - base) / base) * 100) : null
}

/** 12 -> "+12%", -5 -> "−5%", 0 -> "0%" */
export const percento = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`

/** Media delle uscite sui soli mesi che hanno movimenti (non diviso 12). */
export function mediaMensile(movs: Movimento[]): { media: number; mesi: number } {
  const mesi = Object.keys(perMese(movs)).length
  return { media: mesi ? Math.round(totali(movs).uscite / mesi) : 0, mesi }
}

interface Props {
  mese: string // YYYY-MM
  movs: Movimento[] // solo quelli del mese
  onGiorno: (g: string) => void
  onMese?: (mese: string) => void // le frecce della tastiera sono uscite dal mese
  scelto?: string // giorno di cui si vede il dettaglio
}

const PASSI: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export function Heatmap({ mese, movs, onGiorno, onMese, scelto = '' }: Props) {
  const griglia = useRef<HTMLDivElement>(null)
  const daFuoco = useRef(false)
  const [attivo, setAttivo] = useState('')
  const adesso = oggi()
  // un solo giorno nel giro di Tab: agli altri si arriva con le frecce
  const fermo = [attivo, scelto, adesso].find((g) => g.startsWith(mese)) ?? `${mese}-01`

  useEffect(() => {
    if (!daFuoco.current) return
    daFuoco.current = false
    griglia.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  })
  const tasti = (e: KeyboardEvent) => {
    const passo = PASSI[e.key]
    if (!passo || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const g = addGiorni(fermo, passo)
    if (!g.startsWith(mese)) {
      if (!onMese) return
      onMese(g.slice(0, 7))
    }
    daFuoco.current = true
    setAttivo(g)
  }

  const nomeMese = MESI[+mese.slice(5) - 1]
  const pg = perGiorno(movs)
  const spese = Object.values(pg).map((x) => totali(x).uscite).filter((x) => x > 0)
  return (
    <div className="cal-zona">
      <div ref={griglia} className="cal-griglia" role="grid" aria-label={`${nomeMese} ${mese.slice(0, 4)}`} onKeyDown={tasti}>
        <div className="cal-sett" role="row">
          {GIORNI.map((d) => <b key={d} role="columnheader" aria-label={d} className="cal-h">{d[0].toUpperCase()}</b>)}
        </div>
        {celleMese(mese).map((sett, r) => (
          <div key={r} className="cal-sett" role="row">
            {sett.map((g, c) => {
              if (!g) return <span key={c} role="gridcell" />
              const { uscite, entrate } = totali(pg[g] ?? [])
              const parti = [uscite > 0 && `uscite ${euro(uscite)}`, entrate > 0 && `entrate ${euro(entrate)}`].filter(Boolean)
              return (
                <div key={c} role="gridcell" aria-selected={g === scelto}>
                  <button
                    className={`cella${g === adesso ? ' oggi' : ''}${g > adesso ? ' cal-futuro' : ''}${g === scelto ? ' cal-scelto' : ''}`}
                    data-l={livello(uscite, spese)}
                    tabIndex={g === fermo ? 0 : -1}
                    aria-current={g === adesso ? 'date' : undefined}
                    onClick={() => (setAttivo(g), onGiorno(g))}
                  >
                    <span>{+g.slice(8)}</span>
                    {uscite > 0 && <small>{euroBreve(uscite)}</small>}
                    {entrate > 0 && <small>+{euroBreve(entrate)}</small>}
                    {/* il nome accessibile comincia da ciò che si vede: serve al controllo vocale */}
                    <span className="sr-only">, {GIORNI[c]} {+g.slice(8)} {nomeMese}: {parti.join(', ') || (pg[g] ? 'solo investimenti o da dare' : 'nessun movimento')}</span>
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {spese.length > 0 && (
        <p className="cal-legenda">
          <span>Spesa bassa {[1, 2, 3, 4].map((l) => <i key={l} data-l={l} />)} alta</span> <span>Il + sono entrate</span>
        </p>
      )}
    </div>
  )
}
