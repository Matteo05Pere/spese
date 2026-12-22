import { useId } from 'react'

/** Scelta singola fra poche voci, sempre visibili. Sono radio veri: frecce della tastiera e annuncio "selezionato" inclusi. */
export function Segmenti<T extends string>({ etichetta, valori, valore, onCambia }: { etichetta: string; valori: readonly (readonly [T, string])[]; valore: T; onCambia: (v: T) => void }) {
  const nome = useId()
  return (
    <div className="segmenti" role="radiogroup" aria-label={etichetta}>
      {valori.map(([v, testo]) => (
        <label key={v}>
          <input type="radio" className="sr-only" name={nome} checked={v === valore} onChange={() => onCambia(v)} />
          <span>{testo}</span>
        </label>
      ))}
    </div>
  )
}
