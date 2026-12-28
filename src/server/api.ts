import type { IncomingMessage, ServerResponse } from 'node:http'
import { InputError } from '../core/index.js'
import { fetchLedger, HorizonError, latest } from '../stellar/horizon.js'

const statuses = {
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

export async function api(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = req.url ?? ''
  if (!path.startsWith('/api/')) return next()
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  const host = req.headers.host
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  try {
    if (
      req.method !== 'GET' ||
      !host ||
      !['localhost', '127.0.0.1'].some((h) => host === h + ':' + req.socket.localPort) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) ||
      !['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site'] as string | undefined)
    )
      throw new InputError('BAD_INPUT', 'Expected a same-origin local GET.')
    const match = /^\/api\/testnet\/ledgers\/([^/]+)$/.exec(path)
    if (path === '/api/testnet/latest') res.end(JSON.stringify(await latest(controller.signal)))
    else if (match) res.end(JSON.stringify((await fetchLedger(match[1]!, controller.signal)).batch))
    else throw new InputError('BAD_INPUT', 'Unknown Testnet route.')
  } catch (cause) {
    const error =
      cause instanceof InputError || cause instanceof HorizonError ? cause : new HorizonError('UPSTREAM')
    const { code, message } = error
    res.statusCode = statuses[code]
    res.end(
      JSON.stringify({
        error: { code, message, retryable: res.statusCode >= 500 || code === 'RATE_LIMIT' },
      }),
    )
  }
}
