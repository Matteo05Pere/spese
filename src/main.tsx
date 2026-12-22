import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { idbStorage } from './storage'
import { StoreProvider } from './store'

const storage = idbStorage()
navigator.storage?.persist?.() // chiede al browser di non cancellare i dati se serve spazio
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider storage={storage}>
      <App />
    </StoreProvider>
  </StrictMode>,
)
