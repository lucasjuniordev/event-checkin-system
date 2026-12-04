import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './base.css'
import { Entrada } from './Entrada'
import { Portaria } from './Portaria'

// duas telas, sem roteador: #/ é a apresentação e #/portaria é o app
function App() {
  const [rota, setRota] = useState(location.hash)
  useEffect(() => {
    const on = () => { setRota(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on)
  }, [])
  return rota.startsWith('#/portaria') ? <Portaria /> : <Entrada />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
