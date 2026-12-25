import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Open the dev server to the local network, to test on a phone.
    host: true,
    // The API runs on its own port. The proxy makes it look like the same
    // address, as after a deploy. changeOrigin off: the API gets the address that
    // the browser has, and compares it with where a change comes from.
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/animationEvent.js', './src/test/setup.js'],
  },
})
