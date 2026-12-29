import { defineConfig } from 'vite'
import { api } from './src/server/api.js'

import { pack } from './src/web/recorded.js'
import fixture from './fixtures/ledger.json' with { type: 'json' }
import { decodeBatch } from './src/stellar/decode.js'

// Ship only normalized inputs. The browser still computes every report with the shared engine.
const batch = decodeBatch(fixture)

export default defineConfig({
  define: { __RECORDED_BATCH__: JSON.stringify(pack(batch)) },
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
