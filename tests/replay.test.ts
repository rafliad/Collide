import { expect, test } from 'vitest'
import { FeeBumpTransaction, Networks, TransactionBuilder } from '@stellar/stellar-sdk'
import snapshot from '../fixtures/testnet-6481194.json' with { type: 'json' }
import { analyze } from '../src/core/index.js'
import { decodeBatch } from '../src/stellar/decode.js'

test('independent SDK trace confirms the shared write in ledger 6481194', () => {
  const key = 'AAAABgAAAAH3tcSuTooIHSzp8QBhf0j3+dA1kOlA8Z8nViFhfXSYQwAAABAAAAABAAAAAgAAAA8AAAADQmFsAAAAABIAAAAAAAAAAETOD3HeXflIQ6E/y14lXA7GP3uFKi/UbMO14KqfFM+uAAAAAQ=='
  const pair = ([[37, 1], [46, 0]] as const).map(([index, position]) => {
    const row = snapshot.records[index]!
    expect(row.successful).toBe(true)
    const outer = TransactionBuilder.fromXDR(row.envelope_xdr, Networks.TESTNET)
    expect(Buffer.from(outer.hash()).toString('hex')).toBe(row.hash)
    if (!(outer instanceof FeeBumpTransaction)) throw new Error('Expected fee bump')
    const envelope = outer.innerTransaction.toEnvelope()
    if (!('v1' in envelope)) throw new Error('Expected v1 transaction')
    const ext = envelope.v1.tx.ext
    if (!('sorobanData' in ext)) throw new Error('Expected Soroban data')
    expect(ext.sorobanData.resources.footprint.readWrite[position]!.toXDR('base64')).toBe(key)
    return row.hash
  })
  const batch = decodeBatch(snapshot)
  expect(batch).toMatchObject({ received: 69, failed: 1, other: 10 })
  const report = analyze(batch.calls)
  expect(report).toMatchObject({ nodes: 58, conflictingPairs: 65, isolated: 20, contestedKeys: 80 })
  expect(report.edges[0]?.pair).toEqual(pair)
  expect(report.edges[0]?.keys).toContain(key)
})
