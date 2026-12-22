import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ToastProvider } from './components/Toast'
import './index.css'
import { StatoProvider } from './stato'
import { idbStorage } from './storage'
import { StoreProvider } from './store'
import { applicaTema, leggiTema } from './tema'

applicaTema(leggiTema())
const storage = idbStorage()
navigator.storage?.persist?.() // chiede al browser di non cancellare i dati se serve spazio
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider storage={storage}>
      <StatoProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </StatoProvider>
    </StoreProvider>
  </StrictMode>,
)
