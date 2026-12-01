import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), {
    name: 'production-content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const headers = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8')
      const policy = headers.match(/^\s*Content-Security-Policy: (.+)$/m)?.[1]
      if (!policy) throw new Error('Missing production Content-Security-Policy in public/_headers')
      // Static hosts such as GitHub Pages cannot apply _headers. Framing rules require a response header.
      const content = policy.split(';').map((directive) => directive.trim())
        .filter((directive) => !directive.startsWith('frame-ancestors ')).join('; ')
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content }, injectTo: 'head-prepend' }]
    },
  }, VitePWA({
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
