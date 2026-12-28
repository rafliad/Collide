import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, excludeKey } from '../dist/core/index.js'
import { decodeBatch } from '../dist/stellar/decode.js'

const fixture = name => readFileSync(new URL('../fixtures/' + name, import.meta.url), 'utf8')
const { received, failed, other, calls, keys } = decodeBatch(fixture('ledger.json'))
assert.deepEqual([received, failed, other, calls.length], [45, 4, 7, 34])
const original = analyze(calls)
const { hotspots, ...projection } = original
assert.equal(JSON.stringify(projection), JSON.stringify(JSON.parse(fixture('expected.json'))))
const top = hotspots[0]
const after = excludeKey(calls, top.key)
assert.equal(after.conflictingPairs, 3)
assert.equal(top.exclusivePairs, original.conflictingPairs - after.conflictingPairs)
assert.deepEqual(analyze(calls), original)
console.log({ received, failed, other, eligible: calls.length, pairs: original.conflictingPairs,
  isolated: original.isolated, contested: hotspots.length, excluded: keys.get(top.key).label,
  remaining: after.conflictingPairs })
console.log('Exact projection and reset matched. Surviving edges:')
console.log(JSON.stringify(after.edges, null, 2))
const edge = after.edges[0]
console.log('Trace of the first surviving pair before exclusion:')
for (const id of edge.pair) {
  const call = calls.find(item => item.id === id)
  console.log(id)
  for (const key of [top.key, ...edge.keys]) {
    const mode = call.readWrite.includes(key) ? 'W' : 'R'
    console.log(mode, keys.get(key).label, key)
  }
}
