import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path' // 👈 импорт path

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'), // 👈 псевдоним
      },
    },
  server: {
      host: true, // слушать на всех интерфейсах (0.0.0.0)
      allowedHosts: true,
      proxy: {
        '/api': 'http://localhost:3000'
      }
    },
})
