import { expect, test } from 'vitest'
import proof from '../experiments/voting/testnet.json' with { type: 'json' }
import { compareVotes } from '../src/stellar/voting.js'

test('same four voters across distinct ledgers in two Testnet deployments', () => {
  const first = compareVotes(proof.global)
  const second = compareVotes(proof.partitioned)
  expect(first.voters).toEqual(second.voters)
  expect(first.report).toMatchObject({ nodes: 4, conflictingPairs: 6, contestedKeys: 1 })
  expect(second.report).toMatchObject({ nodes: 4, conflictingPairs: 0, isolated: 4 })
  expect(() => compareVotes({ ...proof.global, contract: proof.partitioned.contract })).toThrow()
  const votes = proof.global.votes
  expect(() => compareVotes({ ...proof.global, votes: [...votes, votes[0]!] })).toThrow()
})
