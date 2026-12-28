export type Call = { id: string, readOnly: string[], readWrite: string[] }
export type Edge = { pair: [string, string], keys: string[] }
export type KeyStat = {
  key: string, readers: number, writers: number, affectedPairs: number, exclusivePairs: number
}
export type Report = {
  nodes: number, conflictingPairs: number, isolated: number, contestedKeys: number,
  edges: Edge[], hotspots: KeyStat[]
}

export class InputError extends Error {
  constructor(readonly code: 'BAD_INPUT' | 'LIMIT' | 'INVALID_XDR' | 'HASH_MISMATCH',
              detail: string, readonly index?: number) {
    super(code + (index === undefined ? '' : ' at index ' + index) + ': ' + detail)
  }
}

export function normalize(calls: readonly Call[]): Call[] {
  if (!Array.isArray(calls)) throw new InputError('BAD_INPUT', 'Expected calls array')
  if (calls.length > 200) throw new InputError('LIMIT', 'Maximum 200 calls')
  const ids = new Set<string>()
  let total = 0
  return Array.from(calls, (call: Call, index) => {
    if (!call || typeof call.id !== 'string' || !call.id || ids.has(call.id))
      throw new InputError('BAD_INPUT', 'Missing or duplicate call ID', index)
    ids.add(call.id)
    const { id, readOnly, readWrite } = call
    if (!Array.isArray(readOnly) || !Array.isArray(readWrite))
      throw new InputError('BAD_INPUT', 'Expected two access arrays', index)
    const size = readOnly.length + readWrite.length
    total += size
    if (size > 256 || total > 10_000)
      throw new InputError('LIMIT', 'Maximum 256 accesses per call and 10000 per batch', index)
    for (const key of [...readOnly, ...readWrite]) {
      if (typeof key !== 'string' || !key) throw new InputError('BAD_INPUT', 'Invalid key', index)
    }
    const writes = new Set(readWrite)
    return { id, readOnly: [...new Set(readOnly)].filter(k => !writes.has(k)), readWrite: [...writes] }
  })
}

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0

function indexCalls(calls: readonly Call[]) {
  const entries = new Map<string, { readers: string[], writers: string[] }>()
  const entry = (key: string) => {
    let item = entries.get(key)
    if (!item) {
      item = { readers: [], writers: [] }
      entries.set(key, item)
    }
    return item
  }
  for (const { id, readOnly, readWrite } of normalize(calls)) {
    for (const key of readOnly) entry(key).readers.push(id)
    for (const key of readWrite) entry(key).writers.push(id)
  }
  return entries
}

function report(calls: readonly Call[], exclude?: string): Report {
  const entries = indexCalls(calls)
  if (exclude !== undefined && !entries.has(exclude)) throw new InputError('BAD_INPUT', 'Unknown key')

  // Bound the full workload before allocating any pairs, even for a what-if.
  const stats = new Map<string, KeyStat>()
  let reasons = 0
  for (const [key, item] of entries) {
    const readers = item.readers.length
    const writers = item.writers.length
    const affectedPairs = writers * (writers - 1) / 2 + writers * readers
    reasons += affectedPairs
    if (reasons > 100_000) throw new InputError('LIMIT', 'Maximum 100000 pair reasons')
    if (affectedPairs && key !== exclude)
      stats.set(key, { key, readers, writers, affectedPairs, exclusivePairs: 0 })
  }

  const pairs = new Map<string, Edge>()
  function connect(a: string, b: string, key: string) {
    const pair: Edge['pair'] = a < b ? [a, b] : [b, a]
    const id = JSON.stringify(pair)
    const existing = pairs.get(id)
    if (existing) existing.keys.push(key)
    else pairs.set(id, { pair, keys: [key] })
  }

  for (const [key, { readers, writers }] of entries) {
    if (!stats.has(key)) continue
    for (const [i, writer] of writers.entries()) {
      for (let j = 0; j < i; j++) connect(writer, writers[j]!, key)
      for (const reader of readers) connect(writer, reader, key)
    }
  }

  const edges = [...pairs.values()].sort((a, b) =>
    compare(a.pair[0], b.pair[0]) || compare(a.pair[1], b.pair[1]))
  const connected = new Set<string>()
  for (const { pair, keys } of edges) {
    connected.add(pair[0]).add(pair[1])
    keys.sort()
    if (keys.length === 1) stats.get(keys[0]!)!.exclusivePairs++
  }
  const hotspots = [...stats.values()].sort((a, b) =>
    b.affectedPairs - a.affectedPairs || compare(a.key, b.key))
  return {
    nodes: calls.length, conflictingPairs: edges.length, isolated: calls.length - connected.size,
    contestedKeys: hotspots.length, edges, hotspots
  }
}

export function analyze(calls: readonly Call[]): Report {
  return report(calls)
}

export function excludeKey(calls: readonly Call[], key: string): Report {
  if (typeof key !== 'string') throw new InputError('BAD_INPUT', 'Expected a key')
  return report(calls, key)
}
