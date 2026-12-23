import { coloreCategoria, inizialeCategoria, stileCategoria } from '../categorie-stile'
import { Icona } from './Icone'

/** Cerchio tinto con il disegno della categoria, o la sua iniziale se l'ha creata l'utente. Decorativo: il nome va scritto accanto. */
export function IconaCategoria({ nome }: { nome: string }) {
  const { icona } = stileCategoria(nome)
  return <span className="icona-cat colore-cat" style={coloreCategoria(nome)} aria-hidden="true">{icona ? <Icona nome={icona} /> : inizialeCategoria(nome)}</span>
}
