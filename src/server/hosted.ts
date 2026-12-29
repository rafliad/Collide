import { InputError } from '../core/index.js'
import { domainError, statuses } from '../stellar/errors.js'
import { latest, readLedger } from '../stellar/transport.js'
import { ledgerQuery } from './route.js'

// Vercel serves the static build. Leave XDR validation and analysis
// to the existing browser decoder. Never proxy a client-supplied URL.
export async function hosted(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  const headers = { 'Cache-Control': 'no-store' }
  try {
    if (request.method !== 'GET' ||
        (origin !== null && origin !== url.origin) ||
        (site !== null && !['same-origin', 'none'].includes(site))) {
      throw new InputError('BAD_INPUT', 'Expected a same-origin GET.')
    }
    if (url.pathname === '/api/testnet/latest' && !url.search)
      return Response.json(await latest(request.signal), { headers })
    const input = ledgerQuery(url)
    const batch = await readLedger(input, request.signal)
    const body = JSON.stringify(batch)
    if (new TextEncoder().encode(body).length > 4 * 1024 * 1024)
      throw new InputError('LIMIT', 'Ledger exceeds the hosted response limit. Try another ledger or use the local demo.')
    return new Response(body, { headers: { ...headers, 'Content-Type': 'application/json' } })
  } catch (cause) {
    const error = domainError(cause)
    return Response.json({ error }, { status: statuses[error.code], headers })
  }
}
