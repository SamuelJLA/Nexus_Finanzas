import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// ⚡ CÓDIGO NUEVO: Registrar el Service Worker al cargar en producción o local
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('PWA: Service Worker registrado con éxito', reg.scope))
      .catch(err => console.error('PWA: Error al registrar el Service Worker', err));
  });
}