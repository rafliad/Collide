import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { tools } from './schema.js'
import { execute } from './tools.js'

export function createServer(version: string, extra: typeof tools = [], run = execute) {
  const server = new Server({ name: 'collide', version }, { capabilities: { tools: {} } })
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [...tools, ...extra] }))
  server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) =>
    run(params.name, params.arguments, signal))
  return server
}
