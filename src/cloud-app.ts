import { toJson } from './backup'
import { cloudStorage } from './cloud'
import { oggi } from './date'
import { segnaBackupFatto } from './promemoria'
import { scarica } from './scarica'
import { apriCanale } from './schede'
import { idbStorage } from './storage'
import { remoto } from './supabase'

const canale = apriCanale(() => {})

export const cloud = cloudStorage(idbStorage(), remoto, {
  // migrazione: prima di unire per la prima volta i dati del dispositivo a quelli del cloud
  prima: (d) => {
    if (!d.movimenti.length && !Object.keys(d.note).length) return
    scarica(`spese-prima-del-cloud-${oggi()}.json`, toJson(d), 'application/json')
    segnaBackupFatto()
  },
  cambiati: () => canale.invia({}), // lo Store (questa e le altre schede) rilegge
})

cloud.sync()
addEventListener('online', () => cloud.sync())
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && cloud.sync())
