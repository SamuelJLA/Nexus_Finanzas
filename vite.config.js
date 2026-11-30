import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['vite.svg'],
      manifest: {
        name: 'Nexus - Centro de Enfoque y Finanzas',
        short_name: 'Nexus',
        description: 'Dashboard de Productividad y Finanzas Personales VES/USDT',
        theme_color: '#0a0a0a',
        background_color: '#0a0a0a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'vite.svg',
            sizes: '192x192 512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Gasto Rápido (Bs)',
            short_name: 'Gasto VES',
            description: 'Registrar un gasto diario en Bolívares',
            url: '/?accion=gasto-ves',
            icons: [{ src: 'vite.svg', sizes: '192x192', type: 'image/svg+xml' }]
          },
          {
            name: 'Permuta P2P',
            short_name: 'P2P',
            description: 'Cambiar USDT a Bolívares',
            url: '/?accion=p2p',
            icons: [{ src: 'vite.svg', sizes: '192x192', type: 'image/svg+xml' }]
          },
          {
            name: 'Ingreso (USDT)',
            short_name: 'Ingreso',
            description: 'Registrar un ingreso en USDT',
            url: '/?accion=ingreso-usdt',
            icons: [{ src: 'vite.svg', sizes: '192x192', type: 'image/svg+xml' }]
          }
        ]
      }
    })
  ],
  server: {
    host: true
  }
});