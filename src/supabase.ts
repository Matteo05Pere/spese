import { createClient } from '@supabase/supabase-js'
import { canonico, type Remoto, type Righe } from './sync'

const REF = 'aqnmrbvxizddtxvkdlrt'

// Valori pubblici per natura (finiscono nell'app pubblicata): i dati li protegge la RLS. Mai la chiave service_role.
export const supabase = createClient(`https://${REF}.supabase.co`, 'sb_publishable_BXUoF86ZIWT88SxUrqpk3w_dwe9Smvw')

/** C'è un accesso salvato su questo dispositivo? Vale anche offline, quando il token scaduto non si può rinnovare. */
export const haSessione = () => {
  try {
    return !!localStorage.getItem(`sb-${REF}-auth-token`)
  } catch {
    return false
  }
}

const PAGINA = 1000 // il server non dà più righe di così per richiesta
const ok = <T extends { error: { message: string } | null }>(r: T) => {
  if (r.error) throw new Error(r.error.message)
  return r
}

export const remoto: Remoto = {
  utente: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
  async leggi() {
    const out: Righe = {}
    for (let da = 0; ; da += PAGINA) {
      const { data } = ok(await supabase.from('righe').select('chiave, valore').order('chiave').range(da, da + PAGINA - 1))
      for (const r of data!) out[r.chiave] = canonico(r.valore)
      if (data!.length < PAGINA) return out
    }
  },
  async scrivi(utente, metti, togli) {
    const righe = Object.entries(metti).map(([chiave, v]) => ({ user_id: utente, chiave, valore: JSON.parse(v) }))
    for (let i = 0; i < righe.length; i += PAGINA) ok(await supabase.from('righe').upsert(righe.slice(i, i + PAGINA), { onConflict: 'user_id,chiave' }))
    for (let i = 0; i < togli.length; i += 100) ok(await supabase.from('righe').delete().in('chiave', togli.slice(i, i + 100))) // nell'indirizzo: a blocchi piccoli
  },
}
