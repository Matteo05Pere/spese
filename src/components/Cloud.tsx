import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { cloud } from '../cloud-app'
import { haSessione, supabase } from '../supabase'

function Accesso({ entrato }: { entrato?: () => void }) {
  const [errore, setErrore] = useState('')
  const [attesa, setAttesa] = useState(false)

  const accedi = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setAttesa(true)
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
    setAttesa(false)
    setErrore(!error ? '' : error.message === 'Invalid login credentials' ? 'Email o password sbagliate.' : `Accesso non riuscito: ${error.message}`)
    if (!error) cloud.sync(), entrato?.()
  }

  return (
    <form onSubmit={accedi}>
      <p className="imp-testo">Accedi per avere gli stessi dati su telefono e PC.</p>
      <label>Email<input type="email" name="email" autoComplete="username" required /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
      {errore && <p className="imp-testo" role="alert">{errore}</p>}
      <button type="submit" disabled={attesa}>Accedi</button>
    </form>
  )
}

/** All'apertura chiede l'accesso. "Più tardi" lascia usare i dati del dispositivo, anche senza rete. */
export function Porta({ children }: { children: ReactNode }) {
  const [chiedi, setChiedi] = useState(() => !haSessione())
  if (!chiedi) return children
  return (
    <main className="porta">
      <h1>Spese</h1>
      <div className="card imp-cloud">
        <Accesso entrato={() => setChiedi(false)} />
        <button type="button" className="link" onClick={() => setChiedi(false)}>Più tardi</button>
      </div>
    </main>
  )
}

/** Accesso e stato della sincronizzazione. Niente registrazione: l'utente si crea dalla dashboard di Supabase. */
export function Cloud() {
  const stato = useSyncExternalStore(cloud.ascolta, cloud.stato)
  const [email, setEmail] = useState<string>()
  useEffect(() => supabase.auth.onAuthStateChange((_, s) => setEmail(s?.user.email)).data.subscription.unsubscribe, [])

  return (
    <section aria-labelledby="imp-cloud">
      <header className="titolo-sezione"><h2 id="imp-cloud">Sincronizzazione</h2></header>
      <div className="card imp-cloud">
        {email ? (
          <>
            <p className="imp-testo">Accesso con <b>{email}</b></p>
            <p className="imp-testo" role="status">
              {stato.inCorso ? 'Sincronizzo…' : stato.errore ? `Non riuscita: ${stato.errore}. I dati restano su questo dispositivo.` : stato.ultima ? `Sincronizzato alle ${stato.ultima.toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })}` : ''}
            </p>
            <div className="imp-azioni-cloud">
              <button type="button" disabled={stato.inCorso} onClick={() => cloud.sync()}>Sincronizza ora</button>
              <button type="button" className="sec" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Esci</button>
            </div>
          </>
        ) : (
          <Accesso />
        )}
      </div>
    </section>
  )
}
