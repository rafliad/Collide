import manifest from '../../package.json' with { type: 'json' }
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from './server.js'

const server = createServer(manifest.version)
await server.connect(
  new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 6 * 1024 * 1024 }),
)
