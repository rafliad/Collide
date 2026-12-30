import { analyze, normalize, InputError, type Call, type Report } from './index.js'

export function metrics(report: Report) {
  const { nodes, conflictingPairs, contestedKeys, isolated } = report
  const possiblePairs = nodes * (nodes - 1) / 2
  return {
    nodes, conflictingPairs, contestedKeys, isolated, possiblePairs,
    conflictRate: possiblePairs ? conflictingPairs / possiblePairs : null,
  }
}

function difference(a: Report, b: Report) {
  const existing = new Set(b.edges.map(({ pair }) => JSON.stringify(pair)))
  const changed = a.edges.filter(({ pair }) => !existing.has(JSON.stringify(pair)))
  return {
    count: changed.length,
    sample: changed.slice(0, 10).map(({ pair }) => pair),
    truncated: changed.length > 10,
  }
}

// IDs align scenarios. The caller must keep inputs and starting conditions comparable.
export function compareBatches(baseline: readonly Call[], candidate: readonly Call[]) {
  const before = analyze(baseline)
  const after = analyze(candidate)
  const ids = new Set(baseline.map(call => call.id))
  if (before.nodes !== after.nodes || candidate.some(call => !ids.has(call.id)))
    throw new InputError('BAD_INPUT', 'Use the same set of call IDs in both workloads.')
  return {
    impact: impact(baseline, candidate, before, after),
    baseline: metrics(before),
    candidate: metrics(after),
    deltaPairs: after.conflictingPairs - before.conflictingPairs,
    added: difference(after, before),
    removed: difference(before, after),
  }
}

// A net rate can hide substitutions. Count each changed pair once at each endpoint.
function impact(base: readonly Call[], next: readonly Call[], before: Report, after: Report) {
  function snapshot(calls: readonly Call[], report: Report) {
    const rows = new Map(normalize(calls).map(c => [c.id, {
      reads: c.readOnly.length, writes: c.readWrite.length, peers: new Set<string>(),
    }]))
    for (const { pair: [a, b] } of report.edges) {
      rows.get(a)!.peers.add(b)
      rows.get(b)!.peers.add(a)
    }
    return rows
  }
  const left = snapshot(base, before)
  const right = snapshot(next, after)
  const calls = Array.from(left, ([id, a]) => {
    const b = right.get(id)!
    let retained = 0
    for (const peer of a.peers) if (b.peers.has(peer)) retained++
    return {
      id, added: b.peers.size - retained, removed: a.peers.size - retained, retained,
      readOnlyDelta: b.reads - a.reads, writableDelta: b.writes - a.writes,
    }
  }).sort((a, b) => b.added - a.added || b.writableDelta - a.writableDelta ||
    b.readOnlyDelta - a.readOnlyDelta || b.removed - a.removed || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return {
    calls,
    gainedPeers: calls.filter(c => c.added > 0).length,
    maxReadOnlyIncrease: Math.max(0, ...calls.map(c => c.readOnlyDelta)),
    maxWritableIncrease: Math.max(0, ...calls.map(c => c.writableDelta)),
    readOnlyDelta: calls.reduce((sum, c) => sum + c.readOnlyDelta, 0),
    writableDelta: calls.reduce((sum, c) => sum + c.writableDelta, 0),
  }
}
