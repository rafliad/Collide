import { expect, test } from 'vitest'
import { FeeBumpTransaction, Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import ledger from '../fixtures/ledger.json' with { type: 'json' }
import { decodeBatch } from '../src/stellar/decode.js'
import { analyze, excludeKey } from '../src/core/index.js'

const first = ledger.records[0]!
const record = (patch: object) => ({ ...ledger, records: [{ ...first, ...patch }] })

test('fee bump uses outer ID and inner footprint', () => {
  const row = ledger.records.find(r => r.hash.startsWith('20446b'))!
  const tx = TransactionBuilder.fromXDR(row.envelope_xdr, Networks.TESTNET)
  if (!(tx instanceof FeeBumpTransaction)) throw new Error('Expected a fee bump')
  const batch = decodeBatch(record(row))
  expect(batch.calls[0]?.id).toBe(row.hash)
  expect(batch.calls[0]?.readWrite).toHaveLength(4)
  const inner = decodeBatch(record({
    hash: Buffer.from(tx.innerTransaction.hash()).toString('hex'), envelope_xdr: tx.innerTransaction.toXDR()
  }))
  expect(batch.calls[0]).toEqual({ ...inner.calls[0], id: row.hash })
})

test('identically labelled Reserve entries remain distinct after excluding Balance', () => {
  const { calls, keys } = decodeBatch(ledger)
  const original = analyze(calls)
  const [balance, a, b] = original.hotspots
  expect(balance).toMatchObject({ writers: 4, affectedPairs: 6, exclusivePairs: 3 })
  expect(keys.get(balance!.key)?.label).toContain('Balance')
  expect(keys.get(a!.key)?.label).toContain('Reserve')
  expect(keys.get(a!.key)).toEqual(keys.get(b!.key))
  expect(a!.key).not.toBe(b!.key)
  expect(analyze([
    { id: 'A', readOnly: [], readWrite: [a!.key] },
    { id: 'B', readOnly: [], readWrite: [b!.key] }
  ]).conflictingPairs).toBe(0)
  const remaining = excludeKey(calls, balance!.key)
  expect(remaining.edges).toHaveLength(3)
  for (const edge of remaining.edges) expect(edge.keys).toEqual([a!.key, b!.key])
  expect(analyze(calls)).toEqual(original)
})

test('a matching outer hash cannot substitute for a required footprint', () => {
  const envelope = TransactionBuilder.fromXDR(ledger.records[35]!.envelope_xdr, Networks.TESTNET).toEnvelope()
  if (!('v1' in envelope)) throw new Error('Expected a v1 invocation')
  const tx = new xdr.Transaction({ ...envelope.v1.tx, ext: xdr.TransactionExt.v0() })
  const patched = xdr.TransactionEnvelope.envelopeTypeTx(new xdr.TransactionV1Envelope({ tx, signatures: [] }))
  const envelope_xdr = patched.toXDR('base64')
  const hash = Buffer.from(TransactionBuilder.fromXDR(envelope_xdr, Networks.TESTNET).hash()).toString('hex')
  expect(() => decodeBatch(record({ envelope_xdr, hash }))).toThrow('Missing invocation footprint')
})

test('successful envelopes must decode and match, failed records are counted first', () => {
  expect(() => decodeBatch(record({ envelope_xdr: '?' }))).toThrow('INVALID_XDR at index 0')
  expect(() => decodeBatch(record({ hash: '0'.repeat(64) }))).toThrow('HASH_MISMATCH at index 0')
  expect(decodeBatch(record({ successful: false, envelope_xdr: '?' }))).toMatchObject({ failed: 1, calls: [] })
  expect(() => decodeBatch({ ...ledger, records: [first, first] })).toThrow('index 1')
  expect(() => decodeBatch(record({ envelope_xdr: 'A'.repeat(175000) }))).toThrow('LIMIT')
  expect(() => decodeBatch(' '.repeat(5 * 1024 * 1024 + 1))).toThrow('LIMIT')
})

const item = { id: 'A', readOnly: ['x'], readWrite: [' b '] }
const synthetic = { kind: 'synthetic', calls: [item] }
test('synthetic JSON preserves literal keys and remains separate from observed data', () => {
  expect(decodeBatch(JSON.stringify(synthetic))).toMatchObject(synthetic)
})

test('reject invalid schemas and malformed imports as a whole', () => {
  for (const input of [
    '{', { ...ledger, ledger: 0 }, { ...ledger, network: 'mainnet' }, record({ extra: true }),
    { ...synthetic, ledger: 1 }, { ...synthetic, calls: [item, item] },
    ...[{ id: 'a b' }, { readOnly: ['é'] }, { readWrite: ['a'.repeat(129)] }, { extra: 1 }]
      .map(patch => ({ ...synthetic, calls: [{ ...item, ...patch }] }))
  ]) expect(() => decodeBatch(input)).toThrow('BAD_INPUT')
})
