import React from 'react'
import { createRoot } from 'react-dom/client'
import AutoDeployDeck from '../../src/share/AutoDeployDeck.jsx'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AutoDeployDeck />
  </React.StrictMode>,
)
