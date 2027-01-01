import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { handleMcp } from '../dist/server/mcp-http.js'
import example from '../examples/global-scenario.json' with { type: 'json' }
import { once } from 'node:events'

const live = process.argv.includes('--live')
const deployed = process.argv.includes('--deployed')
const client = new Client({ name: 'collide-smoke', version: '1' })
const server = createServer(async (req, res) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const request = new Request('http://localhost/mcp', {
    method: req.method, headers: req.headers,
    body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
  })
  const response = await handleMcp(request, '127.0.0.1', async () => true)
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
})
const network = globalThis.fetch
try {
  let url = new URL('https://collide.rafliad.site/mcp')
  if (!deployed) {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    url = new URL('http://127.0.0.1:' + server.address().port + '/mcp')
    if (!live) {
      await import('./discovery-fixture.mjs')
      await import('./profile-rpc-fixture.mjs')
      const fixture = globalThis.fetch
      globalThis.fetch = (input, options) => String(input) === 'https://soroban-testnet.stellar.org'
        ? fixture(input, options) : network(input, options)
    }
  }
  await client.connect(new StreamableHTTPClientTransport(url))
  const { tools } = await client.listTools()
  assert.equal(tools.length, 10)
  assert(tools.every(t => t.annotations.readOnlyHint))
  async function call(name, args) {
    const answer = await client.callTool({ name, arguments: args })
    assert(!answer.isError, JSON.stringify(answer.content))
    return answer.structuredContent
  }
  const source = { kind: 'voting', layout: 'global' }
  assert.equal((await call('analyze_batch', { source })).conflictingPairs, 4950)
  assert.equal((await call('compare_batches', { baseline: source, candidate: { ...source, layout: 'partitioned' } })).removed.count, 3750)
  assert((await call('find_hotspots', { source })).hotspots.length)
  assert((await call('inspect_pair', { source, left: 'vote000', right: 'vote001' })).overlap)
  assert((await call('get_recommendations', { source })).recommendations.length)
  assert((await call('get_documentation', { topic: 'profile' })).instructions)
  console.log('Connected, ten tools, analysis and guidance passed.')
  if (!deployed || live) {
    const { contract, source: account } = example.calls[0]
    const args = { contract, source: account, method: 'vote', vary: 'voter', constants: { candidate: 7 } }
    assert((await call('discover_contract', { contract })).methods.some(m => m.name === 'vote'))
    const { scenario } = await call('generate_workload', args)
    assert.equal(scenario.calls.length, 4)
    const { capture } = await call('simulate_workload', { scenario })
    const report = await call('profile_contract', args)
    assert.equal((await call('analyze_batch', { source: capture })).conflictingPairs, 6)
    assert.equal(report.conflictingPairs, 6)
    console.log(live ? 'Live Testnet' : 'Fixture RPC', report.ledgers, report.conflictingPairs)
  }
} finally {
  await client.close()
  server.close()
  globalThis.fetch = network
}
