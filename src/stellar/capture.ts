import { Account, Address, Contract, nativeToScVal, Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk/base'
import { z } from 'zod'
import { analyze, InputError } from '../core/index.js'
import { scenario, type Capture } from './capture-schema.js'
import { decodeBatch } from './decode.js'

const rpc = 'https://soroban-testnet.stellar.org'
const limit = 5 * 1024 * 1024
const responseSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.number(),
  error: z.never().optional(),
  result: z.object({
    error: z.never().optional(),
    restorePreamble: z.never().optional(),
    latestLedger: z.int().positive().max(0xffffffff),
    transactionData: z.string().min(1).max(174764),
    results: z.array(z.object({ xdr: z.string().min(1) })).length(1),
  }),
})

function checked(value: Capture) {
  analyze(decodeBatch(value).calls)
  return value
}

// Compare the same logical actors across deployments by assigning stable IDs.
export function fromReceipts(rows: Array<{
  id: string, ledger: number, hash: string, successful: boolean, envelope_xdr: string
}>): Capture {
  const seen = new Set<string>()
  const calls = rows.map(({ id, ledger, ...record }, index) => {
    if (seen.has(record.hash)) throw new InputError('BAD_INPUT', 'Repeated transaction hash', index)
    seen.add(record.hash)
    const batch = decodeBatch({ network: 'testnet', ledger, records: [record] })
    const tx = TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET)
    const op = tx.operations[0]
    if (!batch.calls.length || !('source' in tx) || tx.operations.length !== 1 ||
        op?.type !== 'invokeHostFunction' || op.func.type !== 'hostFunctionTypeInvokeContract')
      throw new InputError('BAD_INPUT', 'Expected one successful contract invocation', index)
    const envelope = tx.toEnvelope()
    if (!('v1' in envelope) || !('sorobanData' in envelope.v1.tx.ext))
      throw new InputError('INVALID_XDR', 'Missing footprint', index)
    const fn = op.func.invokeContract
    return {
      id, ledger, contract: Address.fromScAddress(fn.contractAddress).toString(),
      source: op.source ?? tx.source, method: fn.functionName.toString(),
      argsXdr: fn.args.map(arg => arg.toXDR('base64')),
      transactionData: envelope.v1.tx.ext.sorobanData.toXDR('base64'),
    }
  })
  return checked({ kind: 'capture', origin: 'recorded', network: 'testnet', calls })
}

async function simulate(transaction: string, id: number, signal?: AbortSignal) {
  const response = await fetch(rpc, {
    method: 'POST', redirect: 'error', signal: AbortSignal.any([AbortSignal.timeout(10000), ...(signal ? [signal] : [])]),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method: 'simulateTransaction', params: { transaction } }),
  })
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new Error('RPC HTTP ' + response.status)
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let bytes = 0
  while (true) {
    const part = await reader.read()
    if (part.done) break
    bytes += part.value.length
    if (bytes > limit) {
      await reader.cancel()
      throw new Error('RPC response exceeds 5 MiB')
    }
    chunks.push(part.value)
  }
  const parsed = responseSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
  if (!parsed.success || parsed.data.id !== id)
    throw new Error('RPC rejected the invocation, requires restoration or returned incomplete data')
  const { latestLedger, transactionData } = parsed.data.result
  return { ledger: latestLedger, transactionData }
}

export async function simulateScenario(input: unknown, signal?: AbortSignal): Promise<Capture> {
  const parsed = scenario.safeParse(input)
  if (!parsed.success) throw new InputError('BAD_INPUT', 'Expected a Testnet invocation scenario.')
  const ids = new Set<string>()
  // Build every unsigned invocation before sending the first request.
  const requests = parsed.data.calls.map((call, index) => {
    if (ids.has(call.id)) throw new InputError('BAD_INPUT', 'Duplicate call ID', index)
    ids.add(call.id)
    try {
      const args = 'args' in call ? call.args.map(({ type, value }) =>
        type === 'address' ? new Address(value).toScVal() : nativeToScVal(value, { type })
      ) : call.argsXdr.map(value => {
        const arg = xdr.ScVal.fromXDR(value, 'base64')
        if (arg.toXDR('base64') !== value) throw new Error()
        return arg
      })
      const transaction = new TransactionBuilder(new Account(call.source, '0'), {
        fee: '100', networkPassphrase: Networks.TESTNET,
      }).addOperation(new Contract(call.contract).call(call.method, ...args)).setTimeout(0).build()
      const { id, contract, source, method } = call
      return {
        call: { id, contract, source, method, argsXdr: args.map(arg => arg.toXDR('base64')) },
        transaction: transaction.toXDR(),
      }
    } catch {
      throw new InputError('BAD_INPUT', 'Invalid account, contract or ScVal argument', index)
    }
  })
  const calls: Capture['calls'] = []
  let bytes = 0
  for (const [index, { call, transaction }] of requests.entries()) {
    try {
      const row = { ...call, ...await simulate(transaction, index + 1, signal) }
      bytes += Buffer.byteLength(JSON.stringify(row))
      if (bytes > limit) throw new Error('Capture exceeds 5 MiB')
      calls.push(row)
    } catch (error) {
      throw new Error('Simulation failed for ' + call.id + ': ' + (error instanceof Error ? error.message : 'RPC error'))
    }
  }
  return checked({ kind: 'capture', origin: 'simulation', network: 'testnet', calls })
}
