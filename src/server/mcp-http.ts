import { isIP } from 'node:net'
import { createHmac } from 'node:crypto'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createServer } from '../mcp/server.js'
import { extra, runRemote } from './remote-tools.js'

// One Redis operation per quota. Never store client payloads or raw addresses.
const increment = "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],60) end return n"
export async function allow(ip: string, simulation: boolean) {
  const url = process.env.COLLIDE_REDIS_URL
  const token = process.env.COLLIDE_REDIS_TOKEN
  if (!url || !token || new URL(url).protocol !== 'https:') throw new Error()
  const hash = createHmac('sha256', token).update(ip).digest('hex')
  const key = 'collide:' + (simulation ? 'sim:' : 'all:') + hash
  const response = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(1800),
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(['EVAL', increment, '1', key]),
  })
  if (!response.ok) throw new Error()
  const { result } = await response.json()
  if (!Number.isSafeInteger(result) || result < 1) throw new Error()
  return result <= (simulation ? 5 : 30)
}

const limit = 1024 * 1024
async function read(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error()
  const chunks: Uint8Array[] = []
  let bytes = 0
  while (true) {
    const part = await reader.read()
    if (part.done) break
    bytes += part.value.length
    if (bytes > limit) {
      void reader.cancel()
      return undefined
    }
    chunks.push(part.value)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function handleMcp(request: Request, ip: string, quota = allow) {
  const headers = { 'Cache-Control': 'no-store' }
  const fail = (status: number, message: string, more = {}) =>
    Response.json({ error: message }, { status, headers: { ...headers, ...more } })
  if (request.method !== 'POST') return fail(405, 'Use POST', { Allow: 'POST' })
  const origin = request.headers.get('origin')
  if (origin !== null && origin !== 'https://collide.rafliad.site') return fail(403, 'Origin rejected')
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? ''))
    return fail(415, 'Expected application/json')
  if (Number(request.headers.get('content-length')) > limit) return fail(413, 'Maximum 1 MiB')
  if (!isIP(ip)) return fail(503, 'Missing trusted address')
  const limited = () => fail(429, 'Rate limit reached', { 'Retry-After': '60' })
  try {
    if (!await quota(ip, false)) return limited()
  } catch { return fail(503, 'Rate limiter unavailable') }
  let body
  try { body = await read(request) } catch { return fail(400, 'Invalid JSON') }
  if (body === undefined) return fail(413, 'Maximum 1 MiB')
  if (!body || typeof body.method !== 'string' || Array.isArray(body)) return fail(400, 'One MCP request required')
  if (body.method === 'tools/call' && ['simulate_workload', 'profile_contract'].includes(body.params?.name)) {
    try {
      if (!await quota(ip, true)) return limited()
    } catch { return fail(503, 'Rate limiter unavailable') }
  }
  const server = createServer('0.1.0', extra, runRemote)
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })
  try {
    await server.connect(transport)
    const response = await transport.handleRequest(request, { parsedBody: body })
    const data = await response.arrayBuffer()
    if (data.byteLength > 65536) return fail(413, 'Result exceeds 64 KiB. Reduce the workload.')
    const out = new Headers(response.headers)
    out.set('Cache-Control', 'no-store')
    return new Response(data.byteLength ? data : null, { status: response.status, headers: out })
  } catch {
    return fail(400, 'Invalid MCP request')
  } finally { await server.close() }
}
