import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

export function clientEnvironment(env, origin) {
  const names = [
    'NODE_USE_ENV_PROXY', 'NODE_EXTRA_CA_CERTS',
    'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'https_proxy', 'http_proxy', 'no_proxy',
  ]
  const network = Object.fromEntries(names.filter((key) => env[key] !== undefined).map((key) => [key, env[key]]))
  return origin ? { ...network, COLLIDE_WEB_ORIGIN: origin } : network
}

export async function withClient(run, origin, launch) {
  const transport = new StdioClientTransport({
    command: launch?.command ?? process.execPath,
    args: launch?.args ?? [fileURLToPath(new URL('../dist/mcp/index.js', import.meta.url))],
    cwd: tmpdir(),
    env: clientEnvironment(process.env, origin),
  })
  const client = new Client({ name: 'collide-check', version: '1.0.0' })
  const errors = []
  client.onerror = (error) => errors.push(error)
  try {
    await client.connect(transport)
    assert.equal(client.getServerVersion().name, 'collide')
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((t) => t.name).sort(), ['analyze_batch', 'compare_batches', 'find_hotspots', 'inspect_pair'])
    assert(tools.every((t) => t.annotations.readOnlyHint))
    async function call(name, args, errorCode) {
      const result = await client.callTool({ name, arguments: args })
      assert(Buffer.byteLength(JSON.stringify(result)) < 65536)
      assert.equal(result.content[0].type, 'text')
      assert(result.content[0].text.length > 0)
      if (errorCode) {
        assert.equal(result.isError, true)
        assert.equal(result.structuredContent.error.code, errorCode)
      } else assert(!result.isError, result.content[0].text)
      return result.structuredContent
    }
    return await run(call, tools)
  } finally {
    await client.close()
    assert.deepEqual(errors, [], 'Unexpected protocol output')
  }
}
