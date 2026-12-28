import { afterEach, expect, test, vi } from 'vitest'
import { fetchLedger, latest } from '../src/stellar/horizon.js'
import ledger from '../fixtures/ledger.json' with { type: 'json' }

afterEach(() => {
  vi.unstubAllGlobals()
})
const response = (records: unknown[]) => Response.json({ _embedded: { records } })
function mock(...results: Response[]) {
  const stub = vi.fn(async () => results.shift()!)
  vi.stubGlobal('fetch', stub)
  return stub
}
const row = { ...ledger.records[0], ledger: 123 }
const full = Array.from({ length: 200 }, (_, i) => ({
  ...row,
  hash: i.toString(16).padStart(64, '0'),
  successful: false,
  paging_token: String(i),
}))

test('strict positive uint32 input prevents upstream calls', async () => {
  const get = mock()
  for (const id of ['', '1.5', '0', '-1', '4294967296', ' 12', '1/2', '1?x', 'https://example.org'])
    await expect(fetchLedger(id)).rejects.toMatchObject({ code: 'BAD_INPUT' })
  expect(get).not.toHaveBeenCalled()
})

test('latest is a single explicit lookup and a classic transaction has no eligible calls', async () => {
  const get = mock(response([{ sequence: 123 }]), response([row]))
  expect(await latest()).toEqual({ sequence: 123 })
  const { report, decoded } = await fetchLedger('123')
  expect(report.nodes).toBe(0)
  expect(decoded.other).toBe(1)
  expect(get).toHaveBeenCalledTimes(2)
  expect(get).toHaveBeenLastCalledWith(
    'https://horizon-testnet.stellar.org/ledgers/123/transactions?limit=200&include_failed=true&order=asc',
    expect.objectContaining({ redirect: 'error' }),
  )
})

test('only accept full page after an empty cursor probe', async () => {
  const get = mock(
    response(full),
    response([]),
    response(full),
    response([row]),
    response(full),
    Response.json({}),
  )
  expect((await fetchLedger('123')).decoded.failed).toBe(200)
  expect(get).toHaveBeenNthCalledWith(
    2,
    expect.stringMatching(/order=asc&cursor=199$/),
    expect.anything(),
  )
  await expect(fetchLedger('123')).rejects.toMatchObject({ code: 'LIMIT' })
  await expect(fetchLedger('123')).rejects.toMatchObject({ code: 'INCOMPLETE' })
})

test('reject unprovable completeness, redirects, invalid envelopes and large payloads', async () => {
  for (const [body, code] of [
    [Response.json({}), 'INCOMPLETE'],
    [new Response('{'), 'INCOMPLETE'],
    [response([{ ...row, ledger: 1 }]), 'INCOMPLETE'],
    [response([{ ledger: 123 }]), 'INCOMPLETE'],
    [response(full.map((item) => ({ ...item, paging_token: null }))), 'INCOMPLETE'],
    [response([{ ...row, hash: '0'.repeat(64) }]), 'HASH_MISMATCH'],
    [response([{ ...row, envelope_xdr: 'broken' }]), 'INVALID_XDR'],
    [new Response(null, { status: 302 }), 'UPSTREAM'],
    [new Response(null, { status: 404 }), 'UNAVAILABLE'],
    [new Response(null, { status: 429 }), 'RATE_LIMIT'],
    [new Response(new Uint8Array(15 * 1024 * 1024 + 1)), 'LIMIT'],
    [
      response(full.slice(0, 60).map((item) => ({ ...item, envelope_xdr: 'x'.repeat(100000) }))),
      'LIMIT',
    ],
  ] as const) {
    mock(body)
    await expect(fetchLedger('123')).rejects.toMatchObject({ code })
  }
})

test('deadline aborts the upstream fetch', async () => {
  const controller = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: string, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason))
        }),
    ),
  )
  try {
    const pending = fetchLedger('123')
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' })
    expect(timeout).toHaveBeenCalledWith(10000)
  } finally {
    timeout.mockRestore()
  }
})
