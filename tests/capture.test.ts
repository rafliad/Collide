import { afterEach, expect, test, vi } from 'vitest'
import { Networks, TransactionBuilder } from '@stellar/stellar-sdk/base'
import proof from '../experiments/voting/testnet.json' with { type: 'json' }
import typed from '../examples/testnet-total-typed.json' with { type: 'json' }
import scenario from '../examples/testnet-total.json' with { type: 'json' }
import global from '../fixtures/captures/global-live.json' with { type: 'json' }
import partitioned from '../fixtures/captures/partitioned-live.json' with { type: 'json' }
import { fromReceipts, simulateScenario } from '../src/stellar/capture.js'
import { decodeBatch } from '../src/stellar/decode.js'
import { load } from '../src/web/load.js'
import { execute } from '../src/mcp/tools.js'

afterEach(() => vi.unstubAllGlobals())

test('captured Testnet totals retain the read cost of partitioning in the explorer', () => {
  expect(load(global).batch.calls[0]?.readOnly).toHaveLength(3)
  expect(load(partitioned).batch.calls[0]?.readOnly).toHaveLength(6)
  expect(load(global).batch.calls[0]?.readWrite).toHaveLength(0)
})

test('recorded receipts preserve full keys and replay across MCP and web', async () => {
  const [baseline, candidate] = [proof.global, proof.partitioned].map(layout =>
    fromReceipts(layout.votes.map((v, i) => ({ ...v, id: 'vote' + i }))))
  const original = proof.global.votes[0]!
  const { ledger, ...record } = original
  const call = decodeBatch({ network: 'testnet', ledger, records: [record] }).calls[0]!
  expect(load(baseline).batch.calls[0]).toEqual({ ...call, id: 'vote0' })
  expect(call.readWrite.some(k => k.length > 128)).toBe(true)
  expect((await execute('compare_batches', { baseline, candidate })).structuredContent)
    .toMatchObject({ origins: ['recorded', 'recorded'], deltaPairs: -6 })
  expect(() => fromReceipts([{ ...original, id: 'a', hash: '0'.repeat(64) }])).toThrow(/HASH_MISMATCH/)
})

const result = {
  latestLedger: global.calls[0]!.ledger,
  transactionData: global.calls[0]!.transactionData,
  results: [{ xdr: 'AAAAAQ==' }],
}
test('simulation builds a single unsigned Testnet call and retains the ledger', async () => {
  const mock = vi.fn(async (_url: string, _opts: RequestInit) =>
    Response.json({ jsonrpc: '2.0', id: 1, result }))
  vi.stubGlobal('fetch', mock)
  expect(await simulateScenario(scenario)).toEqual(global)
  const [url, opts] = mock.mock.calls[0]!
  expect(url).toBe('https://soroban-testnet.stellar.org')
  const request = JSON.parse(String(opts.body))
  expect(request.method).toBe('simulateTransaction')
  const tx = TransactionBuilder.fromXDR(request.params.transaction, Networks.TESTNET)
  expect(tx.signatures).toHaveLength(0)
  expect(tx.operations).toHaveLength(1)
})

test('reject invalid calls before network access, fail the whole batch on a later failure', async () => {
  const mock = vi.fn().mockResolvedValueOnce(Response.json({ jsonrpc: '2.0', id: 1, result }))
    .mockResolvedValueOnce(Response.json({ jsonrpc: '2.0', id: 2, result: { error: 'trap' } }))
  vi.stubGlobal('fetch', mock)
  const first = scenario.calls[0]!
  const second = { ...first, id: 'next' }
  for (const change of [{ id: first.id }, { argsXdr: ['bad'] }, { url: 'https://invalid.example' }])
    await expect(simulateScenario({ ...scenario, calls: [first, { ...second, ...change }] })).rejects.toThrow()
  expect(mock).not.toHaveBeenCalled()
  await expect(simulateScenario({ ...scenario, calls: [first, second] })).rejects.toThrow(/next/)
})

test('reject restoration, malformed responses and bad transaction data', async () => {
  for (const patch of [{ restorePreamble: {} }, { latestLedger: 0 }, { results: [] }, { transactionData: 'bad' }]) {
    vi.stubGlobal('fetch', async () => Response.json({ jsonrpc: '2.0', id: 1, result: { ...result, ...patch } }))
    await expect(simulateScenario(scenario)).rejects.toThrow()
  }
})

test('typed inputs normalize to the same capture and reject ambiguous or invalid calls offline', async () => {
  const mock = vi.fn(async () => Response.json({ jsonrpc: '2.0', id: 1, result }))
  vi.stubGlobal('fetch', mock)
  const call = typed.calls[0]!
  for (const change of [
    { argsXdr: [] },
    { args: [{ type: 'u32', value: -1 }] },
    { args: [{ type: 'i32', value: 2147483648 }] },
    { args: [{ type: 'bool', value: 'true' }] },
    { args: [{ type: 'address', value: 'G'.repeat(56) }] },
    { args: [{ type: 'symbol', value: 'invalid symbol' }] },
  ]) {
    await expect(simulateScenario({ ...typed, calls: [call, { ...call, id: 'bad', ...change }] })).rejects.toThrow()
  }
  expect(mock).not.toHaveBeenCalled()
  expect(await simulateScenario(typed)).toEqual(global)
})
