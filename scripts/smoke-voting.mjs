import assert from 'node:assert/strict'
import keys from '../experiments/voting/examples/keys.json' with { type: 'json' }
import { report, summary } from './voting-report.mjs'

// Parser and policy tests only. The PR workflow always builds both contracts.
const hex = key => Buffer.from(keys[key], 'base64').toString('hex')
function sample(shards) {
  const rows = Array.from({ length: 100 }, (_, i) => {
    const n = String(i).padStart(3, '0')
    return ['vote' + n, hex('Voter-' + n), hex('Count-7-' + i % shards)].join(' ')
  })
  return { sha: String(shards).repeat(40), trace: rows.join('\n') }
}

const split = sample(4)
const global = sample(1)
const regression = report(split, global, 0)
assert.equal(regression.policy.passed, false)
assert.equal(regression.added.count, 3750)
assert.match(summary(regression), /FAIL/)
assert.equal(report(global, split, 0).policy.passed, true)
assert.match(summary(report(split, split, null)), /Report only/)
for (const trace of [
  '', split.trace.slice(split.trace.indexOf('\n') + 1),
  split.trace.replace('vote000', 'vote999'),
  split.trace.replace(hex('Voter-000'), hex('Voter-001')),
  split.trace.replace(hex('Count-7-0'), '00'),
  split.trace.replace(hex('Count-7-0'), hex('Count-7-0') + 'zz'),
  split.trace.replace(hex('Voter-000'), 'swap').replace(hex('Voter-001'), hex('Voter-000'))
    .replace('swap', hex('Voter-001')),
]) assert.throws(() => report(split, { ...global, trace }, null))
console.log('Voting report rejects missing, malformed, duplicate and mismatched traces.')
