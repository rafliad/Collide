import { analyze, InputError, type Call, type Report } from './index.js'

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
    baseline: metrics(before),
    candidate: metrics(after),
    deltaPairs: after.conflictingPairs - before.conflictingPairs,
    added: difference(after, before),
    removed: difference(before, after),
  }
}
