import { analyze, InputError } from '../core/index.js'
import { decodeBatch } from './decode.js'
import { HorizonError, readLedger } from './transport.js'
export { latest, HorizonError } from './transport.js'

export async function fetchLedger(input: string, signal?: AbortSignal) {
  const batch = await readLedger(input, signal)
  try {
    const decoded = decodeBatch(batch)
    return { batch, decoded, report: analyze(decoded.calls) }
  } catch (error) {
    if (error instanceof InputError && error.code === 'BAD_INPUT') throw new HorizonError('INCOMPLETE')
    throw error
  }
}
