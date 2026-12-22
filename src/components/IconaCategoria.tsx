import { coloreCategoria, stileCategoria } from '../categorie-stile'

/** Riquadro colorato con l'emoji della categoria. Decorativo: il nome va scritto accanto. */
export function IconaCategoria({ nome }: { nome: string }) {
  return <span className="icona-cat colore-cat" style={coloreCategoria(nome)} aria-hidden="true">{stileCategoria(nome).emoji}</span>
}
