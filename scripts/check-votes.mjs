import assert from 'node:assert/strict'
import proof from '../experiments/voting/testnet.json' with { type: 'json' }
import { compareVotes } from '../dist/stellar/voting.js'

const online = process.argv.includes('--live')
let voters
for (const [layout, run] of Object.entries(proof)) {
  const result = compareVotes(run)
  if (voters) assert.deepEqual(voters, result.voters)
  voters = result.voters
  console.log(layout, run.contract, result.report.nodes, 'votes,', result.report.conflictingPairs, 'pairs')
  if (!online) continue
  for (const receipt of [{ hash: run.upload }, { hash: run.deploy }, ...run.votes]) {
    const url = 'https://horizon-testnet.stellar.org/transactions/' + receipt.hash
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) })
    assert(response.ok, url + ' returned ' + response.status + '. Check Testnet retention.')
    const tx = await response.json()
    assert.equal(tx.hash, receipt.hash)
    assert.equal(tx.successful, true)
    if ('ledger' in receipt) {
      assert.equal(tx.ledger, receipt.ledger)
      assert.equal(tx.envelope_xdr, receipt.envelope_xdr)
    }
    console.log(tx.ledger, tx.hash, 'confirmed')
  }
}
