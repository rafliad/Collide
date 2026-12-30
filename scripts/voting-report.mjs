import assert from 'node:assert/strict'
import { xdr } from '@stellar/stellar-sdk/base'
import { compareBatches } from '../dist/core/compare.js'
import { evaluate } from './policy.mjs'

// The fixed harness emits only changed entries. Reject incomplete or unfamiliar layouts.
function parse(trace) {
  const rows = trace.trimEnd().split('\n')
  assert.equal(rows.length, 100, 'Expected exactly 100 accepted votes')
  const voters = []
  const calls = rows.map((row, index) => {
    const [id, ...hex] = row.split(' ')
    assert.equal(id, 'vote' + String(index).padStart(3, '0'))
    assert.equal(hex.length, 2)
    let voter, counter
    for (const raw of hex) {
      const key = xdr.LedgerKey.fromXDR(Buffer.from(raw, 'hex'))
      assert.equal(Buffer.from(key.toXDR()).toString('hex'), raw)
      assert.equal(key.type, 'contractData')
      const data = key.contractData
      assert.equal(data.durability.name, 'persistent')
      const fields = data.key.vec
      const kind = fields[0].sym.toString()
      if (kind === 'Voter') {
        assert.equal(fields.length, 2)
        assert.equal(fields[1].type, 'scvAddress')
        voter = key.toXDR('base64')
      } else {
        assert.equal(kind, 'Count')
        assert.equal(fields.length, 3)
        assert.equal(fields[1].u32, 7)
        assert.equal(fields[2].type, 'scvU32')
        counter = key.toXDR('base64')
      }
    }
    assert(voter && counter, 'Expected one Voter and one Count per vote')
    voters.push(voter)
    return { id, readOnly: [], readWrite: [voter, counter] }
  })
  assert.equal(new Set(voters).size, 100, 'Expected 100 distinct voters')
  return { voters, calls }
}

export function report(base, head, max) {
  const before = parse(base.trace)
  const after = parse(head.trace)
  assert.deepEqual(before.voters, after.voters, 'Voter sequence changed')
  const data = compareBatches(before.calls, after.calls)
  return {
    origin: 'Local Soroban Wasm · synthetic votes with mocked authorization',
    coverage: 'Changed persistent Voter and Count entries only. Excludes reads and same-value writes.',
    scenario: '100 voters, candidate 7, fresh state per revision, partitioned feature',
    revisions: { baseline: base.sha, candidate: head.sha },
    ...data, ...evaluate(data, max),
  }
}

export function summary(result) {
  const { policy, added, removed, deltaPP } = result
  const status = !policy ? 'Report only' :
    (policy.passed ? 'PASS' : 'FAIL') + ' · allowed increase ' + policy.maxRegressionPP + ' pp'
  const rows = ['baseline', 'candidate'].map(side => {
    const m = result[side]
    return '| ' + side + ' | ' + result.revisions[side].slice(0, 12) + ' | ' +
      m.conflictingPairs + '/' + m.possiblePairs + ' | ' + (m.conflictRate * 100).toFixed(2) + '% |'
  })
  return [
    '## COLLIDE voting contention · ' + status, '',
    result.origin, '', result.scenario, '',
    '| Revision | Commit | Conflicting pairs | Rate |', '| --- | --- | ---: | ---: |', ...rows, '',
    '**' + deltaPP.toFixed(4) + ' pp** · ' + added.count + ' added · ' + removed.count + ' removed', '',
    result.impact.gainedPeers + ' votes gained conflicting peers. ' +
      'Most new peers on one vote: ' + result.impact.calls[0].added + '.', '',
    ...[added, removed].flatMap((diff, i) => diff.count ?
      [(i ? 'Removed' : 'Added') + ' example · ' + diff.sample[0].join(' / '), ''] : []),
    result.coverage, '', 'Potential contention only. No throughput measurement.', '',
  ].join('\n')
}
