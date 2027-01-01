import type { Connect } from 'vite'
import { defineConfig } from 'vite'
import { api } from './src/server/api.js'

import { pack } from './src/web/recorded.js'
import fixture from './fixtures/ledger.json' with { type: 'json' }
import { decodeBatch } from './src/stellar/decode.js'

// Ship only normalized inputs. The browser still computes every report with the shared engine.
const batch = decodeBatch(fixture)

const serveDocs: Connect.NextHandleFunction = (req, _res, next) => {
  if (req.url) req.url = req.url.replace(/^\/docs\/?(?=\?|$)/, '/docs/index.html')
  next()
}

export default defineConfig({
  define: { __RECORDED_BATCH__: JSON.stringify(pack(batch)) },
  build: { outDir: 'dist/web' },
  server: { cors: false },
  preview: { cors: false },
  plugins: [
    {
      name: 'collide-testnet',
      configureServer(server) {
        server.middlewares.use(serveDocs)
        server.middlewares.use(api)
      },
      configurePreviewServer(server) {
        server.middlewares.use(serveDocs)
        server.middlewares.use(api)
      },
    },
  ],
})
