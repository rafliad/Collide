import { FeeBumpTransaction, Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk/base'
import { InputError, normalize, type Call } from '../core/index.js'
import { capture } from './capture-schema.js'
import { toHex } from './hex.js'

type KeyInfo = { kind: string, label: string }
export type Batch = {
  kind: 'synthetic' | 'testnet' | 'capture'
  origin?: 'recorded' | 'simulation'
  ledger?: number
  source?: string
  closedAt?: string
  received: number
  failed: number
  other: number
  calls: Call[]
  keys: Map<string, KeyInfo>
}

function fields(value: unknown, allowed: string[], index?: number): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(k => !allowed.includes(k))) {
    throw new InputError('BAD_INPUT', 'Expected an object with only ' + allowed.join(', '), index)
  }
  return value as Record<string, unknown>
}

function synthetic(raw: unknown[]): Call[] {
  return normalize(raw.map((item, index) => {
    const { id, readOnly, readWrite } = fields(item, ['id', 'readOnly', 'readWrite'], index)
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id))
      throw new InputError('BAD_INPUT', 'Invalid synthetic ID', index)
    function accesses(keys: unknown): string[] {
      if (!Array.isArray(keys) || keys.some(k => typeof k !== 'string' || !/^[ -~]{1,128}$/.test(k)))
        throw new InputError('BAD_INPUT', 'Expected printable ASCII keys of length 1–128', index)
      return keys
    }
    return { id, readOnly: accesses(readOnly), readWrite: accesses(readWrite) }
  }))
}

function describe(key: xdr.LedgerKey): KeyInfo {
  const kind = key.type
  if (key.type !== 'contractData') return { kind, label: kind }
  const data = key.contractData
  const first = data.key.type === 'scvVec' ? data.key.vec?.[0] : data.key
  const name = first?.type === 'scvSymbol' ? first.sym : undefined
  return { kind, label: (name?.toString() || kind).slice(0, 64) + ' (' + data.durability.name + ')' }
}

function footprintCall(id: string, footprint: xdr.LedgerFootprint, keys: Batch['keys'], index: number): Call {
  if (footprint.readOnly.length + footprint.readWrite.length > 256)
    throw new InputError('LIMIT', 'Maximum 256 accesses per call', index)
  const identify = (key: xdr.LedgerKey) => {
    const full = key.toXDR('base64')
    if (!keys.has(full)) keys.set(full, describe(key))
    return full
  }
  return { id, readOnly: footprint.readOnly.map(identify), readWrite: footprint.readWrite.map(identify) }
}

function readInvocation(id: string, envelope: string, keys: Batch['keys'], index: number): Call | null {
  try {
    const outer = TransactionBuilder.fromXDR(envelope, Networks.TESTNET)
    if (outer.toXDR() !== envelope) throw new InputError('INVALID_XDR', 'Noncanonical envelope', index)
    if (toHex(outer.hash()) !== id) throw new InputError('HASH_MISMATCH', 'Outer hash mismatch', index)
    const inner = outer instanceof FeeBumpTransaction ? outer.innerTransaction : outer
    if (inner.operations[0]?.type !== 'invokeHostFunction') return null
    const tx = inner.toEnvelope()
    const ext = 'v1' in tx ? tx.v1.tx.ext : undefined
    const footprint = ext && 'sorobanData' in ext ? ext.sorobanData.resources.footprint : undefined
    if (!footprint) throw new InputError('INVALID_XDR', 'Missing invocation footprint', index)
    return footprintCall(id, footprint, keys, index)
  } catch (error) {
    if (error instanceof InputError) throw error
    throw new InputError('INVALID_XDR', 'Cannot decode Testnet transaction', index)
  }
}

export function decodeBatch(input: unknown): Batch {
  let text: string
  try { text = typeof input === 'string' ? input : JSON.stringify(input) }
  catch { throw new InputError('BAD_INPUT', 'Expected JSON data') }
  const limit = 5 * 1024 * 1024
  if (text && (text.length > limit || new TextEncoder().encode(text).length > limit))
    throw new InputError('LIMIT', 'Batch exceeds 5 MiB')
  if (typeof input === 'string') {
    try { input = JSON.parse(input) }
    catch { throw new InputError('BAD_INPUT', 'Invalid JSON') }
  }
  if (input && typeof input === 'object' && 'kind' in input && input.kind === 'capture') {
    const parsed = capture.safeParse(input)
    if (!parsed.success) throw new InputError('BAD_INPUT', 'Invalid Testnet capture.')
    const keys = new Map<string, KeyInfo>()
    const calls = parsed.data.calls.map(({ id, transactionData }, index) => {
      try {
        const data = xdr.SorobanTransactionData.fromXDR(transactionData, 'base64')
        if (data.toXDR('base64') !== transactionData) throw new Error()
        return footprintCall(id, data.resources.footprint, keys, index)
      } catch (error) {
        if (error instanceof InputError) throw error
        throw new InputError('INVALID_XDR', 'Invalid captured transaction data', index)
      }
    })
    return { kind: 'capture', origin: parsed.data.origin, received: calls.length,
      failed: 0, other: 0, calls: normalize(calls), keys }
  }
  const isSynthetic = input !== null && typeof input === 'object' && 'kind' in input && input.kind === 'synthetic'
  const data = fields(input, isSynthetic ? ['kind', 'calls'] : ['network', 'ledger', 'records', 'source', 'closedAt'])
  const rows = isSynthetic ? data.calls : data.records
  if (!Array.isArray(rows)) throw new InputError('BAD_INPUT', 'Missing calls or records array')
  if (rows.length > 200) throw new InputError('LIMIT', 'Maximum 200 records')
  const keys = new Map<string, KeyInfo>()
  const counts = { received: rows.length, failed: 0, other: 0 }
  if (isSynthetic) return { kind: 'synthetic', ...counts, calls: synthetic(rows), keys }

  const { network, ledger, source, closedAt } = data
  if (network !== 'testnet' || typeof ledger !== 'number' || !Number.isInteger(ledger) ||
      ledger < 1 || ledger > 0xffffffff) throw new InputError('BAD_INPUT', 'Expected Testnet and a positive uint32 ledger')
  if ((source !== undefined && typeof source !== 'string') || (closedAt !== undefined && typeof closedAt !== 'string'))
    throw new InputError('BAD_INPUT', 'Metadata must be strings')

  const seen = new Set<string>()
  const calls: Call[] = []
  for (const [index, row] of rows.entries()) {
    const { hash, successful, envelope_xdr: envelope } = fields(row, ['hash', 'successful', 'envelope_xdr'], index)
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash) || seen.has(hash))
      throw new InputError('BAD_INPUT', 'Invalid or duplicate hash', index)
    seen.add(hash)
    if (typeof successful !== 'boolean' || typeof envelope !== 'string')
      throw new InputError('BAD_INPUT', 'Expected successful flag and envelope string', index)
    const bytes = envelope.length * 3 / 4 - (envelope.endsWith('==') ? 2 : envelope.endsWith('=') ? 1 : 0)
    if (bytes > 128 * 1024) throw new InputError('LIMIT', 'Envelope exceeds 128 KiB', index)
    if (!successful) {
      counts.failed++
      continue
    }
    const call = readInvocation(hash, envelope, keys, index)
    if (call) calls.push(call)
    else counts.other++
  }
  return { kind: 'testnet', ledger, ...counts, keys, calls: normalize(calls),
    ...(source !== undefined && { source }), ...(closedAt !== undefined && { closedAt }) }
}
