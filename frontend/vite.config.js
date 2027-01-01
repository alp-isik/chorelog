import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { freshUnderstandPage } from './scripts/understandPage.js'

// The path of the app, from the same APP_URL as the API: "/chorelog/" for https://alp.example/chorelog,
// and "/" without one. The code reads it from import.meta.env.BASE_URL.
const appUrl = process.env.APP_URL
const base = appUrl ? new URL(appUrl).pathname.replace(/\/*$/, '/') : '/'

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), freshUnderstandPage()],
  server: {
    // Open the dev server to the local network, to test on a phone.
    host: true,
    // The API runs on its own port. The proxy makes it look like the same
    // address, as after a deploy. changeOrigin off: the API gets the address that
    // the browser has, and compares it with where a change comes from.
    proxy: {
      [`${base}api`]: { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    // Longer than one wait of a test (src/test/setup.js), so a failed wait says what it looked for.
    testTimeout: 15000,
    setupFiles: ['./src/test/animationEvent.js', './src/test/setup.js'],
  },
})
