import { useEffect, useState, useSyncExternalStore } from 'react'
import { cloud } from '../cloud-app'
import { supabase } from '../supabase'

/** Accesso e stato della sincronizzazione. Niente registrazione: l'utente si crea dalla dashboard di Supabase. */
export function Cloud() {
  const stato = useSyncExternalStore(cloud.ascolta, cloud.stato)
  const [email, setEmail] = useState<string>()
  const [errore, setErrore] = useState('')
  const [attesa, setAttesa] = useState(false)
  useEffect(() => supabase.auth.onAuthStateChange((_, s) => setEmail(s?.user.email)).data.subscription.unsubscribe, [])

  const accedi = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setAttesa(true)
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
    setAttesa(false)
    setErrore(!error ? '' : error.message === 'Invalid login credentials' ? 'Email o password sbagliate.' : `Accesso non riuscito: ${error.message}`)
    if (!error) cloud.sync()
  }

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
          <form onSubmit={accedi}>
            <p className="imp-testo">Accedi per avere gli stessi dati su telefono e PC.</p>
            <label>Email<input type="email" name="email" autoComplete="username" required /></label>
            <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
            {errore && <p className="imp-testo" role="alert">{errore}</p>}
            <button type="submit" disabled={attesa}>Accedi</button>
          </form>
        )}
      </div>
    </section>
  )
}
