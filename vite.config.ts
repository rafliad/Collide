import { defineConfig } from 'vite'
import { api } from './src/server/api.js'

export default defineConfig({
  build: { outDir: 'dist/web' },
  server: { cors: false },
  preview: { cors: false },
  plugins: [
    {
      name: 'collide-testnet',
      configureServer(server) {
        server.middlewares.use(api)
      },
      configurePreviewServer(server) {
        server.middlewares.use(api)
      },
    },
  ],
})
