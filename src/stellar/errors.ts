import { InputError } from '../core/index.js'
import { HorizonError } from './transport.js'

export const statuses = {
  BAD_INPUT: 400,
  UNAVAILABLE: 404,
  LIMIT: 413,
  INVALID_XDR: 422,
  HASH_MISMATCH: 422,
  RATE_LIMIT: 429,
  INCOMPLETE: 502,
  UPSTREAM: 502,
  TIMEOUT: 504,
}

export function domainError(cause: unknown) {
  const { code, message } =
    cause instanceof InputError || cause instanceof HorizonError ? cause : new HorizonError('UPSTREAM')
  return { code, message, retryable: statuses[code] >= 500 || code === 'RATE_LIMIT' }
}
