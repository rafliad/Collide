// Preloaded only in the isolated preview test. Never contact Testnet from CI.
import assert from 'node:assert/strict'
import votes from '../fixtures/captures/global-votes.json' with { type: 'json' }

globalThis.fetch = async (url, options) => {
  assert.equal(url, 'https://soroban-testnet.stellar.org')
  const { method, id } = JSON.parse(options.body)
  assert.equal(method, 'simulateTransaction')
  const { ledger, transactionData } = votes.calls[id - 1]
  return Response.json({ jsonrpc: '2.0', id, result: {
    latestLedger: ledger, transactionData, results: [{ xdr: 'AAAAAQ==' }],
  } })
}
