import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { setupPwa } from './pwa'

setupPwa()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Манъи нусхабардорӣ, бурридан ва менюи контекстӣ (ба ғайр аз майдонҳои вуруд)
const isEditable = (el) => el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]')
;['copy', 'cut'].forEach(type => {
  document.addEventListener(type, (e) => {
    if (!isEditable(e.target)) e.preventDefault()
  })
})
document.addEventListener('contextmenu', (e) => {
  if (!isEditable(e.target)) e.preventDefault()
})
document.addEventListener('selectstart', (e) => {
  if (!isEditable(e.target)) e.preventDefault()
})
document.addEventListener('dragstart', (e) => {
  if (e.target?.tagName === 'IMG') e.preventDefault()
})
