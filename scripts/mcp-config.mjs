import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../dist/mcp/index.js', import.meta.url))
if (!existsSync(entry)) {
  console.error('Build COLLIDE first with npm run build.')
  process.exitCode = 1
} else {
  const collide = { command: process.execPath, args: [entry] }
  console.log(JSON.stringify({ mcpServers: { collide } }, null, 2))
}
