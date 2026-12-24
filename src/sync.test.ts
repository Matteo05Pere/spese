import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { cloudStorage } from './cloud'
import { idbStorage, memoryStorage, type Storage } from './storage'
import { sincronizza, type Remoto, type Righe } from './sync'
import { IMPOSTAZIONI_DEFAULT, type Movimento } from './types'

const mov = (id: string, nota = 'finto'): Movimento => ({ id, data: '2026-01-02', importo: 150, tipo: 'uscita', metodo: 'Carta', categoria: 'Altro', nota })

function finto() {
  const s = { righe: {} as Righe, chi: 'utente-a' as string | null, rotto: false }
  const remoto: Remoto = {
    utente: async () => s.chi,
    leggi: async () => {
      if (s.rotto) throw new Error('rete')
      return { ...s.righe }
    },
    scrivi: async (_, metti, togli) => {
      Object.assign(s.righe, metti)
      for (const k of togli) delete s.righe[k]
    },
  }
  return { s, remoto }
}
const niente = () => {}
const ids = async (x: Storage) => (await x.load()).movimenti.map((m) => m.id).sort()

describe.each([['memoria', () => memoryStorage()], ['IndexedDB', () => idbStorage(`t${Math.random()}`)]])('sincronizzazione (%s)', (_, nuovo) => {
  it('migra, propaga aggiunte, modifiche e cancellazioni fra due dispositivi', async () => {
    const { remoto } = finto()
    const tel = nuovo(), pc = nuovo()
    await tel.putMovimento(mov('1'))
    await tel.putNota('2026-01-02', 'dal telefono')
    await pc.putMovimento(mov('2'))
    const prima = vi.fn()
    await sincronizza(tel, remoto, prima)
    await sincronizza(pc, remoto, niente)
    await sincronizza(tel, remoto, prima)
    expect(prima).toHaveBeenCalledTimes(1)
    expect(await ids(tel)).toEqual(['1', '2'])
    expect(await ids(pc)).toEqual(['1', '2'])

    await tel.deleteMovimento('1')
    await tel.putMovimento(mov('2', 'cambiato'))
    await sincronizza(tel, remoto, niente)
    await sincronizza(pc, remoto, niente)
    expect((await pc.load()).movimenti).toEqual([mov('2', 'cambiato')])
    expect((await pc.load()).note['2026-01-02']).toBe('dal telefono')
    expect((await sincronizza(pc, remoto, niente))!.cambiati).toBe(false)
  })

  it('tiene entrambe le note cambiate, e una modifica vince su una cancellazione', async () => {
    const { remoto } = finto()
    const a = nuovo(), b = nuovo()
    await a.putMovimento(mov('1'))
    await a.putNota('2026-01-02', 'base')
    await sincronizza(a, remoto, niente)
    await sincronizza(b, remoto, niente)
    await a.deleteMovimento('1')
    await a.putNota('2026-01-02', 'primo')
    await b.putMovimento(mov('1', 'ripreso'))
    await b.putNota('2026-01-02', 'secondo')
    await sincronizza(a, remoto, niente)
    await sincronizza(b, remoto, niente)
    await sincronizza(a, remoto, niente)
    expect((await a.load()).movimenti).toEqual([mov('1', 'ripreso')])
    expect((await a.load()).note['2026-01-02']).toBe('primo\n\nsecondo')
  })

  it('non cancella nulla se il cloud è vuoto, irraggiungibile o senza accesso', async () => {
    const { s, remoto } = finto()
    const a = nuovo()
    await a.putMovimento(mov('1'))
    await sincronizza(a, remoto, niente)
    s.rotto = true
    await expect(sincronizza(a, remoto, niente)).rejects.toThrow('rete')
    s.rotto = false
    s.chi = null
    expect(await sincronizza(a, remoto, niente)).toBeNull()
    s.chi = 'utente-a'
    s.righe = {}
    await sincronizza(a, remoto, niente)
    expect(await ids(a)).toEqual(['1'])
    expect(s.righe['m:1']).toBeDefined()
  })

  it('un dispositivo nuovo prende le impostazioni del cloud così come sono', async () => {
    const { remoto } = finto()
    const a = nuovo(), b = nuovo()
    await a.putImpostazioni({ ...IMPOSTAZIONI_DEFAULT, metodi: ['Carta'] })
    await sincronizza(a, remoto, niente)
    await sincronizza(b, remoto, niente)
    expect((await b.load()).impostazioni.metodi).toEqual(['Carta'])
  })
})

it('lo Storage cloud scrive subito sul dispositivo e poi sincronizza', async () => {
  const { s, remoto } = finto()
  const cambiati = vi.fn()
  const c = cloudStorage(memoryStorage(), remoto, { prima: niente, cambiati, attesa: 0 })
  s.rotto = true
  await c.storage.putMovimento(mov('1'))
  expect(await ids(c.storage)).toEqual(['1'])
  await c.sync()
  expect(c.stato().errore).toBe('rete')
  s.rotto = false
  s.righe = { imp: JSON.stringify(IMPOSTAZIONI_DEFAULT), 'm:2': JSON.stringify(mov('2')) }
  await c.sync()
  expect(cambiati).toHaveBeenCalled()
  expect(await ids(c.storage)).toEqual(['1', '2'])
  expect(s.righe['m:1']).toBeDefined()
})
