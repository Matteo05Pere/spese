/** Barre orizzontali: classi b-in (entrate) e b-out (uscite). */
export function Barre({ righe }: { righe: { label: string; valori: { v: number; cls: string }[]; testo: string }[] }) {
  const max = Math.max(1, ...righe.flatMap((r) => r.valori.map((x) => Math.abs(x.v))))
  if (!righe.length) return <p className="vuoto">Nessun dato.</p>
  return (
    <ul className="barre">
      {righe.map((r) => (
        <li key={r.label}>
          <span className="lab">{r.label}</span>
          <span className="bb">{r.valori.map((x, i) => <i key={i} className={x.cls} style={{ width: `${(Math.abs(x.v) / max) * 100}%`, minWidth: x.v ? 2 : 0 }} />)}</span>
          <span className="val">{r.testo}</span>
        </li>
      ))}
    </ul>
  )
}
