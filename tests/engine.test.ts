import { expect, test } from 'vitest'
import cases from '../fixtures/cases.json' with { type: 'json' }
import { analyze, excludeKey, normalize, type Call, type Edge } from '../src/core/index.js'

const call = (id: string, readWrite: string[], readOnly: string[] = []): Call =>
  ({ id, readOnly, readWrite })

for (const sample of cases) {
  test(sample.name, () => {
    const calls = sample.calls.map(row => {
      const [id, r, w] = row as [string, string[], string[]]
      return call(id, w, r)
    })
    const result = analyze(calls)
    expect([result.conflictingPairs, result.isolated, result.contestedKeys]).toEqual(sample.expected)
  })
}

function naive(input: Call[]): Edge[] {
  const calls = [...input].sort((a, b) => a.id < b.id ? -1 : 1)
  const edges: Edge[] = []
  for (const [i, a] of calls.entries()) {
    for (const b of calls.slice(i + 1)) {
      const keys = [...new Set([...a.readWrite, ...b.readWrite])].filter(k =>
        (a.readWrite.includes(k) || a.readOnly.includes(k)) &&
        (b.readWrite.includes(k) || b.readOnly.includes(k))).sort()
      if (keys.length) edges.push({ pair: [a.id, b.id], keys })
    }
  }
  return edges
}

test('100 seeded comparisons, reversed order, mixed modes and exclusions', () => {
  let seed = 6470855
  const random = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed / 2 ** 32 * max)
  }
  const keys = () => Array.from({ length: random(7) }, () => 'k' + random(10))
  for (let run = 0; run < 100; run++) {
    const input = Array.from({ length: random(15) }, (_, i) => call('c' + i, keys(), keys()))
    const saved = structuredClone(input)
    const result = analyze(input)
    expect(result.edges).toEqual(naive(input))
    expect(analyze([...input].reverse())).toEqual(result)
    for (const stat of result.hotspots) {
      const after = excludeKey(input, stat.key)
      expect(result.conflictingPairs - after.conflictingPairs).toBe(stat.exclusivePairs)
      expect(result.edges.filter(e => e.keys.includes(stat.key))).toHaveLength(stat.affectedPairs)
    }
    expect(input).toEqual(saved)
  }
})

test('write dominates read, ties use ASCII and exclusion keeps other reasons', () => {
  const input = [call('a', ['Z', '_', 'Z'], ['Z']), call('B', ['_'], ['Z', 'Z'])]
  expect(normalize(input)[0]).toEqual(call('a', ['Z', '_']))
  expect(analyze(input).hotspots).toEqual([
    { key: 'Z', readers: 1, writers: 1, affectedPairs: 1, exclusivePairs: 0 },
    { key: '_', readers: 0, writers: 2, affectedPairs: 1, exclusivePairs: 0 }
  ])
  expect(excludeKey(input, '_').edges).toEqual([{ pair: ['B', 'a'], keys: ['Z'] }])
  expect(() => excludeKey(input, 'missing')).toThrow('Unknown key')
})

const writers = (n: number, keys: string[]) =>
  Array.from({ length: n }, (_, i) => call(String(i), keys))

test('100 writers with a global and four partitioned counters', () => {
  const batch = (groups: number) => writers(100, []).map(({ id }, i) =>
    call(id, [id, 'counter' + i % groups]))
  expect(analyze(batch(1))).toMatchObject({ conflictingPairs: 4950, isolated: 0, contestedKeys: 1 })
  const split = analyze(batch(4))
  expect(split).toMatchObject({ conflictingPairs: 1200, isolated: 0, contestedKeys: 4 })
  expect(split.hotspots.map(k => k.writers)).toEqual([25, 25, 25, 25])
})

test('bounds raw access sizes before deduplication and pair reasons before expansion', () => {
  expect(() => analyze(writers(201, []))).toThrow('LIMIT')
  expect(() => analyze(writers(1, Array(257).fill('x')))).toThrow('LIMIT')
  expect(() => analyze(writers(200, Array(51).fill('x')))).toThrow('LIMIT')
  expect(() => analyze(writers(200, [...'abcdef']))).toThrow('100000 pair reasons')
  expect(() => analyze([call('a', []), call('a', [])])).toThrow('index 1')
})
