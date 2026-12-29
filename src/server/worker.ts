import { InputError } from '../core/index.js'
import { domainError, statuses } from '../stellar/errors.js'
import { latest, readLedger } from '../stellar/transport.js'

// Static files are served by Workers Assets. Leave XDR validation and analysis
// to the existing browser decoder. Never proxy a client-supplied URL.
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const origin = request.headers.get('origin')
    const site = request.headers.get('sec-fetch-site')
    const headers = { 'Cache-Control': 'no-store' }
    try {
      if (request.method !== 'GET' || url.search ||
          (origin !== null && origin !== url.origin) ||
          (site !== null && !['same-origin', 'none'].includes(site))) {
        throw new InputError('BAD_INPUT', 'Expected a same-origin GET.')
      }
      if (url.pathname === '/api/testnet/latest')
        return Response.json(await latest(request.signal), { headers })
      const match = /^\/api\/testnet\/ledgers\/([0-9]+)$/.exec(url.pathname)
      if (!match) throw new InputError('BAD_INPUT', 'Unknown Testnet route.')
      return Response.json(await readLedger(match[1]!, request.signal), { headers })
    } catch (cause) {
      const error = domainError(cause)
      return Response.json({ error }, { status: statuses[error.code], headers })
    }
  },
}
