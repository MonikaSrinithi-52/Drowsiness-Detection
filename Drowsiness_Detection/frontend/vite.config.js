import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    basicSsl(),
  ],
  server: {
    watch: {
      // Exclude large MediaPipe binary assets from hot-reload watcher
      // (prevents EBUSY crashes on Windows with .wasm / .data files)
      ignored: ['**/public/mediapipe/**'],
    },
  },
})
