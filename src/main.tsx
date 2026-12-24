import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Porta } from './components/Cloud'
import { ToastProvider } from './components/Toast'
import './index.css'
import { StatoProvider } from './stato'
import { cloud } from './cloud-app'
import { StoreProvider } from './store'
import { applicaTema, leggiTema } from './tema'

applicaTema(leggiTema())
const storage = cloud.storage
navigator.storage?.persist?.() // chiede al browser di non cancellare i dati se serve spazio
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Porta>
      <StoreProvider storage={storage}>
        <StatoProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </StatoProvider>
      </StoreProvider>
    </Porta>
  </StrictMode>,
)
