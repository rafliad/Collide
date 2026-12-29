import { afterEach, expect, test, vi } from 'vitest'
import worker from '../src/server/worker.js'

afterEach(() => { vi.unstubAllGlobals() })
const origin = 'https://collide.example'
const get = (path: string, init?: RequestInit) => worker.fetch(new Request(origin + '/api/testnet/' + path, init))
test('rejects cross-origin, write and malformed requests before fetching', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  for (const path of ['ledgers/0', 'ledgers/4294967296', 'ledgers/foo', 'latest?target=other'])
    expect((await get(path)).status).toBe(400)
  expect((await get('latest', { method: 'POST' })).status).toBe(400)
  expect((await get('latest', { headers: { origin: 'https://other.example' } })).status).toBe(400)
  expect(fetch).not.toHaveBeenCalled()
})
test('production routes read fixed Testnet endpoints and preserve retry errors', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ _embedded: { records: [{ sequence: 42 }] } }))
    .mockResolvedValueOnce(Response.json({ _embedded: { records: [] } }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
  vi.stubGlobal('fetch', fetch)
  expect(await (await get('latest')).json()).toEqual({ sequence: 42 })
  expect(await (await get('ledgers/42')).json()).toMatchObject({ network: 'testnet', ledger: 42, records: [] })
  expect(fetch.mock.calls[1]?.[0]).toBe('https://horizon-testnet.stellar.org/ledgers/42/transactions?limit=200&include_failed=true&order=asc')
  expect((await get('latest')).status).toBe(429)
})
