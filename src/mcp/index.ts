import manifest from '../../package.json' with { type: 'json' }
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { tools } from './schema.js'
import { execute } from './tools.js'

// Validate tool arguments in the handler to return bounded domain errors even for invalid input.
const server = new Server({ name: 'collide', version: manifest.version }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools }))
server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) =>
  execute(params.name, params.arguments, signal),
)

// Leave space for the protocol envelope around up to 5 MiB of tool arguments.
await server.connect(
  new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 6 * 1024 * 1024 }),
)
