import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { registerServiceWorker } from './pwa/registerSW'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

registerServiceWorker({
  onUpdateAvailable: (applyUpdate) => {
    window.dispatchEvent(new CustomEvent('gradex:pwa-update', { detail: { applyUpdate } }))
  },
})
