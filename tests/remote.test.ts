import { afterEach, expect, test, vi } from 'vitest'
import { allow, handleMcp } from '../src/server/mcp-http.js'
import api from '../api/mcp.js'
import { runRemote } from '../src/server/remote-tools.js'

const ip = '192.0.2.1'
const post = (value: unknown, headers = {}) => new Request('https://collide.rafliad.site/mcp', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
  body: JSON.stringify(value),
})
const rpc = (name: string, args: unknown = {}) => ({
  jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args },
})
const pass = async () => true
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

test('public access fails closed and rejects cross-origin, batch and oversized requests', async () => {
  vi.stubEnv('COLLIDE_REMOTE_MCP', '')
  expect((await api.fetch(post({}))).status).toBe(503)
  vi.stubEnv('COLLIDE_REDIS_URL', '')
  expect((await handleMcp(post({}), ip)).status).toBe(503)
  expect((await handleMcp(post({}, { Origin: 'https://other.example' }), ip, pass)).status).toBe(403)
  expect((await handleMcp(post([rpc('profile_contract')]), ip, pass)).status).toBe(400)
  expect((await handleMcp(post('x'.repeat(1048576)), ip, pass)).status).toBe(413)
  expect((await handleMcp(post({}), '', pass)).status).toBe(503)
})

test('both simulation paths consume the extra budget before executing', async () => {
  for (const name of ['simulate_workload', 'profile_contract']) {
    const quota = vi.fn(async (_ip: string, expensive: boolean) => !expensive)
    const r = await handleMcp(post(rpc(name)), ip, quota)
    expect(r.status).toBe(429)
    expect(quota.mock.calls).toEqual([[ip, false], [ip, true]])
  }
  expect((await handleMcp(post(rpc('get_documentation')), ip, async () => false)).status).toBe(429)
})

test('shared quota writes only expiring pseudonymous counters and applies inclusive limits', async () => {
  vi.stubEnv('COLLIDE_REDIS_URL', 'https://redis.example')
  vi.stubEnv('COLLIDE_REDIS_TOKEN', 'example')
  const counts = new Map<string, number>()
  vi.stubGlobal('fetch', async (_url: string, options: RequestInit) => {
    const body = String(options.body)
    expect(body).not.toContain(ip)
    const [, script, , key] = JSON.parse(body)
    expect(script).toContain('EXPIRE')
    const n = (counts.get(key) ?? 0) + 1
    counts.set(key, n)
    return Response.json({ result: n })
  })
  for (let i = 1; i <= 31; i++) {
    expect(await allow(ip, false)).toBe(i <= 30)
    expect(await allow(ip, true)).toBe(i <= 5)
  }
})

test('raw HTTP client can list tools and request help without session state', async () => {
  const list = await handleMcp(post({ jsonrpc: '2.0', method: 'tools/list', id: 1 }), ip, pass)
  expect(list.headers.get('cache-control')).toBe('no-store')
  expect((await list.json()).result.tools).toHaveLength(10)
  const r = await handleMcp(post(rpc('get_documentation', { topic: 'privacy' })), ip, pass)
  expect((await r.json()).result.structuredContent.topic).toBe('privacy')
})

test('bad workloads and caller-provided hosts cannot initiate RPC', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  expect((await runRemote('simulate_workload', { scenario: { network: 'testnet', calls: Array(11).fill({}) } })).isError).toBe(true)
  expect((await runRemote('discover_contract', { contract: 'C'.repeat(56), rpc: 'https://example.org' })).isError).toBe(true)
  expect(fetch).not.toHaveBeenCalled()
})
