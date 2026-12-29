import { Address, Networks, TransactionBuilder, scValToNative } from '@stellar/stellar-sdk/base'
import { analyze } from '../core/index.js'
import { decodeBatch } from './decode.js'

type Receipt = { ledger: number, hash: string, successful: boolean, envelope_xdr: string }

// Decode each receipt in its own ledger. Pool only for the explicit comparison.
// Offline hashes check envelope identity. Horizon verifies inclusion separately.
export function compareVotes({ contract, votes }: { contract: string, votes: Receipt[] }) {
  const voters = new Set<string>()
  const calls = votes.map(({ ledger, ...record }) => {
    const batch = decodeBatch({ network: 'testnet', ledger, records: [record] })
    const call = batch.calls[0]
    const tx = TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET)
    const op = tx.operations[0]
    if (!('source' in tx) || !call || op?.type !== 'invokeHostFunction' || op.func.type !== 'hostFunctionTypeInvokeContract')
      throw new Error('Expected a successful contract invocation')
    const fn = op.func.invokeContract
    if (Address.fromScAddress(fn.contractAddress).toString() !== contract ||
        fn.functionName.toString() !== 'vote' || fn.args.length !== 2 ||
        scValToNative(fn.args[0]!) !== tx.source || scValToNative(fn.args[1]!) !== 7 ||
        voters.has(tx.source)) throw new Error('Unexpected ballot or repeated voter')
    voters.add(tx.source)
    return call
  })
  return { report: analyze(calls), voters: [...voters].sort() }
}
