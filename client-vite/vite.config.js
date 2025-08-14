// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'), // ajusta la ruta a donde tengas user.schema.js
    },
  },
  server: {
    fs: { allow: ['..'] }, // permite ../shared en dev
  },
})
