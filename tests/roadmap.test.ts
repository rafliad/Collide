import { expect, test, vi } from 'vitest'
import { Networks, rpc } from '@stellar/stellar-sdk'
import { discover, generate, type Method } from '../src/stellar/discovery.js'
import { analyze, excludeKey } from '../src/core/index.js'
import { recommendations } from '../src/core/advice.js'
import { match, visual } from '../src/stellar/visual.js'
import before from '../fixtures/captures/global-votes.json' with { type: 'json' }
import after from '../fixtures/captures/partitioned-votes.json' with { type: 'json' }
import example from '../examples/global-scenario.json' with { type: 'json' }

const { contract, source } = example.calls[0]!
const vote: Method = {
  name: 'vote', inputs: [{ name: 'voter', type: 'Address' }, { name: 'candidate', type: 'U32' }],
  outputs: ['Bool'], supported: true,
}

test('discovery only queries Testnet, filters constructors and flags unsupported methods', async () => {
  const lookup = vi.spyOn(rpc.Server.prototype, 'getContractMethods').mockResolvedValue([
    vote, { ...vote, name: '__constructor' },
    { ...vote, name: 'complex', inputs: [{ name: 'data', type: 'Vec' }] },
  ])
  try {
    await expect(discover('bad')).rejects.toThrow()
    expect(lookup).not.toHaveBeenCalled()
    const methods = await discover(contract)
    expect(lookup).toHaveBeenCalledWith(contract, Networks.TESTNET)
    expect(methods.map(m => [m.name, m.supported])).toEqual([['vote', true], ['complex', false]])
    expect(() => generate(contract, methods[1]!, source, 2, undefined, new Map())).toThrow(/argsXdr/)
    lookup.mockRejectedValue(new Error('network'))
    await expect(discover(contract)).rejects.toThrow(/specification/)
  } finally {
    lookup.mockRestore()
  }
})

test('fixed candidate and deterministic voters reproduce the live scenario', () => {
  const plan = generate(contract, vote, source, 4, 'voter', new Map([['candidate', 7]]))
  expect(plan.calls).toEqual(example.calls.map((call, i) => ({ ...call, id: 'call00' + i })))
  for (const n of [1, 201, 4.5]) expect(() => generate(contract, vote, source, n, 'voter', new Map())).toThrow()
  expect(() => generate(contract, vote, source, 2, 'bad', new Map())).toThrow()
  expect(() => generate(contract, vote, source, 2, 'voter', new Map([['candidate', -1]]))).toThrow()
})

test('advice uses exclusive pair counts even when two keys cause the same pair', () => {
  const calls = [
    { id: 'a', readOnly: [], readWrite: ['k', 'x'] },
    { id: 'b', readOnly: ['k', 'x'], readWrite: [] },
  ]
  const advice = recommendations(analyze(calls))
  expect(advice[0]!.remainingPairs).toBe(excludeKey(calls, 'k').conflictingPairs)
  expect(advice[0]!.suggestion).toMatch(/readers/)
  expect(recommendations(analyze([]))).toEqual([])
})

test('matrix compares matched captures, rejects misleading comparisons and escapes labels', () => {
  const html = visual(match(before, after))
  expect(html).toContain('6 removed')
  expect(html).toContain('vote0 / vote1')
  expect(html).toContain('Count')
  expect(visual(match(after, before))).toContain('6 added')
  expect(() => match(before, { ...after, origin: 'recorded' })).toThrow()
  const changed = structuredClone(after)
  changed.calls[0]!.method = 'other'
  expect(() => match(before, changed)).toThrow()
  const batch = { kind: 'synthetic', calls: ['a', 'b'].map(id => ({
    id, readOnly: [], readWrite: ['<script>'],
  })) }
  const safe = visual(match(batch, batch))
  expect(safe).toContain('&lt;script&gt;')
  expect(safe).not.toContain('<script>')
})
