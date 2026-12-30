import { Networks, StrKey, rpc } from '@stellar/stellar-sdk'
import { z } from 'zod'
import { argument, scenario } from './capture-schema.js'

const identifier = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,31}$/)
const methods = z.array(z.object({
  name: identifier,
  inputs: z.array(z.object({ name: identifier, type: identifier })).max(32),
  outputs: z.array(identifier),
})).max(256)

export async function discover(contract: string) {
  if (!StrKey.isValidContract(contract)) throw new Error('Expected a valid C… contract address.')
  const server = new rpc.Server('https://soroban-testnet.stellar.org', { timeout: 20000 })
  server.httpClient.defaults.maxContentLength = 5 * 1024 * 1024
  server.httpClient.defaults.maxRedirects = 0
  try {
    const raw = await server.getContractMethods(contract, Networks.TESTNET)
    return methods.parse(raw).filter(fn => !fn.name.startsWith('__')).map(fn => ({
      ...fn, supported: fn.inputs.every(i =>
        ['Address', 'Bool', 'U32', 'I32', 'Symbol', 'String'].includes(i.type)),
    }))
  } catch {
    throw new Error('Cannot read the Testnet contract specification. Check deployment and RPC availability or use a scenario file.')
  }
}

export type Method = Awaited<ReturnType<typeof discover>>[number]

// Deterministic public test identities, with no signing keys or funding.
function sample(type: string, index: number) {
  switch (type) {
    case 'Address': return StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 20 + index))
    case 'Bool': return index % 2 === 0
    case 'U32': case 'I32': return index + 1
    case 'String': case 'Symbol': return 'sample' + index
    default: throw new Error('Unsupported type. Use a scenario with argsXdr.')
  }
}

export function generate(contract: string, fn: Method, source: string, count: number,
  vary: string | undefined, constants: Map<string, unknown>) {
  if (!fn.supported) throw new Error('Unsupported type. Use a scenario with argsXdr.')
  if (!Number.isInteger(count) || count < 2 || count > 200) throw new Error('Expected 2–200 calls.')
  const names = new Set(fn.inputs.map(i => i.name))
  if ((vary !== undefined && !names.has(vary)) ||
      [...constants.keys()].some(k => !names.has(k) || k === vary))
    throw new Error('Choose one existing variable input and supply only other inputs as constants.')
  if (!StrKey.isValidEd25519PublicKey(source)) throw new Error('Expected a public G… source.')
  const calls = Array.from({ length: count }, (_, i) => ({
    contract, source, method: fn.name, id: 'call' + String(i).padStart(3, '0'),
    args: fn.inputs.map(({ name, type }) => {
      const value = constants.has(name) ? constants.get(name) : sample(type, name === vary ? i : 0)
      const arg = argument.safeParse({ type: type.toLowerCase(), value })
      if (!arg.success || (arg.data.type === 'address' &&
          !StrKey.isValidContract(arg.data.value) && !StrKey.isValidEd25519PublicKey(arg.data.value)))
        throw new Error('Invalid ' + type + ' value for ' + name)
      return arg.data
    }),
  }))
  return scenario.parse({ network: 'testnet', calls })
}
