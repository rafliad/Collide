import { afterEach, expect, test, vi } from 'vitest'
import latest from '../api/testnet/latest.js'
import ledger from '../api/testnet/ledger.js'

afterEach(() => { vi.unstubAllGlobals() })
const origin = 'https://collide.example'
const get = (path: string, init?: RequestInit) =>
  (path.startsWith('latest') ? latest : ledger).fetch(new Request(origin + '/api/testnet/' + path, init))

test('rejects cross-origin, write and malformed requests before fetching', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  for (const path of ['ledger?sequence=0', 'ledger?sequence=4294967296', 'ledger?sequence=foo',
    'ledger', 'ledger?sequence=42&sequence=43', 'ledger?sequence=42&target=other', 'latest?target=other'])
    expect((await get(path)).status).toBe(400)
  expect((await get('latest', { method: 'POST' })).status).toBe(400)
  expect((await get('latest', { headers: { origin: 'https://other.example' } })).status).toBe(400)
  expect((await get('ledger?sequence=42', { headers: { 'sec-fetch-site': 'cross-site' } })).status).toBe(400)
  expect(fetch).not.toHaveBeenCalled()
})
test('production routes read fixed Testnet endpoints and preserve retry errors', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ _embedded: { records: [{ sequence: 42 }] } }))
    .mockResolvedValueOnce(Response.json({ _embedded: { records: [] } }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
  vi.stubGlobal('fetch', fetch)
  expect(await (await get('latest')).json()).toEqual({ sequence: 42 })
  const response = await get('ledger?sequence=42')
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toMatchObject({ network: 'testnet', ledger: 42, records: [] })
  expect(fetch.mock.calls[1]?.[0]).toBe('https://horizon-testnet.stellar.org/ledgers/42/transactions?limit=200&include_failed=true&order=asc')
  expect((await get('latest')).status).toBe(429)
})
test('returns a structured error instead of truncating an oversized hosted ledger', async () => {
  const records = Array.from({ length: 35 }, (_, i) => ({ ledger: 42, hash: String(i), successful: true, envelope_xdr: 'A'.repeat(125_000) }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ _embedded: { records } })))
  const response = await get('ledger?sequence=42')
  expect(response.status).toBe(413)
  expect(await response.json()).toMatchObject({ error: { code: 'LIMIT', retryable: false } })
})
