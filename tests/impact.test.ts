import { expect, test } from 'vitest'
import { compareBatches } from '../src/core/compare.js'
import { match, visual } from '../src/stellar/visual.js'

const call = (id: string, readOnly: string[], readWrite: string[]) => ({ id, readOnly, readWrite })
const before = [call('a', [], ['x']), call('b', ['x'], []), call('c', [], [])]
const after = [call('c', ['x'], []), call('b', [], []), call('a', ['x'], ['x', 'x'])]

test('equal rates can conceal peer substitutions and individual entry increases', () => {
  const data = compareBatches(before, after)
  expect(data.deltaPairs).toBe(0)
  expect(data.impact).toMatchObject({
    readOnlyDelta: 0, writableDelta: 0, gainedPeers: 2,
    maxReadOnlyIncrease: 1, maxWritableIncrease: 0,
    calls: [
      { id: 'c', added: 1, removed: 0, readOnlyDelta: 1 },
      { id: 'a', added: 1, removed: 1, retained: 0, readOnlyDelta: 0, writableDelta: 0 },
      { id: 'b', added: 0, removed: 1, readOnlyDelta: -1 },
    ],
  })
  expect(compareBatches([...before].reverse(), [...after].reverse())).toEqual(data)
  const html = visual(match({ kind: 'synthetic', calls: before }, { kind: 'synthetic', calls: after }))
  expect(html).toContain('New peers · c')
  expect(html).toContain('Lost peers · b')
})

test('impact includes pairs outside the sample and counts each peer once', () => {
  const base = Array.from({ length: 200 }, (_, i) => call(String(i).padStart(64, '0'), [], []))
  const head = base.map(c => call(c.id, [], ['x', 'y']))
  const data = compareBatches(base, head)
  expect(data.added.truncated).toBe(true)
  expect(data.impact.calls.reduce((n, c) => n + c.added, 0)).toBe(2 * 19900)
  expect(data.impact.maxWritableIncrease).toBe(2)
  expect(JSON.stringify(data).length).toBeLessThan(60000)
  expect(compareBatches(head, head).impact.calls[0]!.retained).toBe(199)
  expect(compareBatches([], []).impact.maxWritableIncrease).toBe(0)
})
