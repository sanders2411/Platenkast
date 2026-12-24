import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relatief, zodat de app onder elk pad op GitHub Pages werkt.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // 'prompt' zonder melding: een nieuwe versie wacht tot de app opnieuw opent.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeAssets: ['icoon-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        name: 'Platenkast',
        short_name: 'Platenkast',
        lang: 'nl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#ff5a3c',
        theme_color: '#ff5a3c',
        icons: [
          { src: 'icoon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icoon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
})
