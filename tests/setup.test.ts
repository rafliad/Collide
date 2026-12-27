import { Networks, TransactionBuilder } from '@stellar/stellar-sdk'
import { assert, expect, test } from 'vitest'
import ledger from '../fixtures/ledger.json' with { type: 'json' }
import { toHex } from '../src/stellar/hex.js'

test('hex output keeps leading zeroes and uses lowercase', () => {
  expect(toHex(Uint8Array.of(0, 10, 16, 255))).toBe('000a10ff')
})

test('the SDK reproduces a recorded outer transaction hash offline', () => {
  expect(ledger.network).toBe('testnet')
  const record = ledger.records.find(record => record.successful)
  assert(record, 'Expected a successful transaction in the recorded ledger')

  const transaction = TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET)
  expect(toHex(transaction.hash())).toBe(record.hash)
})
