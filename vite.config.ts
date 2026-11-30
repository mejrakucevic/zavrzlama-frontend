import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:5000',
    },
  },
  build: {
    // Granice država za mapu (~750 KB) su namerno u posebnom fajlu koji se
    // učitava samo na stranici Pogodi državu, pa upozorenje za njega ne važi
    chunkSizeWarningLimit: 800,
  },
})
