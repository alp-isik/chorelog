import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Open the dev server to the local network, to test on a phone.
    host: true,
    // The API runs on its own port. The proxy makes it look like the same
    // address, so the browser needs no CORS and the code stays the same
    // after a deploy.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/animationEvent.js', './src/test/setup.js'],
  },
})
