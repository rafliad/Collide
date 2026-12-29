import type { IncomingMessage, ServerResponse } from 'node:http'
import { InputError } from '../core/index.js'
import { fetchLedger, latest } from '../stellar/horizon.js'
import { domainError, statuses } from '../stellar/errors.js'
import { ledgerQuery } from './route.js'

export async function api(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = req.url ?? ''
  if (!path.startsWith('/api/')) return next()
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  const host = req.headers.host
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  try {
    const health = path === '/api/health' && req.method === 'HEAD'
    if (
      (!health && req.method !== 'GET') ||
      !host ||
      !['localhost', '127.0.0.1'].some((h) => host === h + ':' + req.socket.localPort) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) ||
      !['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site'] as string | undefined)
    )
      throw new InputError('BAD_INPUT', 'Expected a same-origin local GET.')
    if (health) {
      res.setHeader('X-Collide', 'ready')
      res.end()
      return
    }
    const match = /^\/api\/testnet\/ledgers\/([^/]+)$/.exec(path)
    if (path === '/api/testnet/latest') res.end(JSON.stringify(await latest(controller.signal)))
    else if (match) res.end(JSON.stringify((await fetchLedger(match[1]!, controller.signal)).batch))
    else {
      const input = ledgerQuery(new URL(path, 'http://' + host))
      res.end(JSON.stringify((await fetchLedger(input, controller.signal)).batch))
    }
  } catch (cause) {
    const error = domainError(cause)
    res.statusCode = statuses[error.code]
    res.end(JSON.stringify({ error }))
  }
}
