import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// Su GitHub Pages l'app sta in /spese/: la build di pubblicazione imposta BASE=/spese/
export default defineConfig({
  base: process.env.BASE ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Spese',
        short_name: 'Spese',
        lang: 'it',
        start_url: '.',
        display: 'standalone',
        background_color: '#f3f4f7',
        theme_color: '#f3f4f7',
        // tenendo premuta l'icona (Android): apre subito il foglio di un movimento nuovo
        shortcuts: [{ name: 'Nuova spesa', url: './?nuovo', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] }],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
