import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), VitePWA({
    injectRegister: false,
    registerType: 'prompt',
    manifest: {
      id: './',
      name: 'Logbook',
      short_name: 'Logbook',
      description: 'A local-first personal logbook.',
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: '#101012',
      theme_color: '#101012',
      icons: [
        { src: 'logbook-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'logbook-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'logbook-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['index.html', 'assets/**/*.{js,css,png,svg,woff2}', 'logbook-apple.png'],
      navigateFallback: 'index.html',
      skipWaiting: false,
      clientsClaim: false,
      cleanupOutdatedCaches: true,
    },
  })],
})
