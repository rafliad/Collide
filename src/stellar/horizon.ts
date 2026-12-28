import { analyze, InputError } from '../core/index.js'
import { decodeBatch } from './decode.js'
import { sequence } from './sequence.js'

const root = 'https://horizon-testnet.stellar.org/ledgers'
const maxPage = 15 * 1024 * 1024
const messages = {
  INCOMPLETE: 'Horizon returned an incomplete or inconsistent ledger.',
  UNAVAILABLE: 'This ledger is unavailable. Try a more recent ledger.',
  RATE_LIMIT: 'Horizon rate limit reached. Wait before retrying.',
  TIMEOUT: 'Horizon did not respond within 10 seconds.',
  UPSTREAM: 'Cannot reach Horizon. Check your connection and retry.',
}

export class HorizonError extends Error {
  constructor(readonly code: keyof typeof messages) {
    super(messages[code])
  }
}

function incomplete(): never {
  throw new HorizonError('INCOMPLETE')
}
function limit(): never {
  throw new InputError('LIMIT', 'Horizon response exceeds the analysis limits.')
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) incomplete()
  return value as Record<string, unknown>
}

async function page(url: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(10_000)
  const abort = signal ? AbortSignal.any([timeout, signal]) : timeout
  try {
    const response = await fetch(url, { redirect: 'error', signal: abort })
    if (response.status !== 200 || Number(response.headers.get('content-length')) > maxPage) {
      await response.body?.cancel()
      if (response.status === 404) throw new HorizonError('UNAVAILABLE')
      if (response.status === 429) throw new HorizonError('RATE_LIMIT')
      if (response.status === 206) incomplete()
      if (response.status !== 200) throw new HorizonError('UPSTREAM')
      limit()
    }
    if (!response.body) incomplete()
    let bytes = 0
    let text = ''
    const decoder = new TextDecoder('utf-8', { fatal: true })
    const reader = response.body.getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.length
      if (bytes > maxPage) {
        await reader.cancel()
        limit()
      }
      text += decoder.decode(value, { stream: true })
    }
    const data = object(JSON.parse(text + decoder.decode()))
    const rows = object(data._embedded).records
    if (!Array.isArray(rows)) incomplete()
    return rows.map(object)
  } catch (error) {
    if (error instanceof HorizonError || error instanceof InputError) throw error
    if (timeout.aborted || (error instanceof Error && error.name === 'TimeoutError'))
      throw new HorizonError('TIMEOUT')
    if (error instanceof SyntaxError) incomplete()
    throw new HorizonError('UPSTREAM')
  }
}

export async function latest(signal?: AbortSignal) {
  const rows = await page(root + '?order=desc&limit=1', signal)
  const value = rows[0]?.sequence
  if (
    rows.length !== 1 ||
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 0xffffffff
  )
    incomplete()
  return { sequence: value }
}

export async function fetchLedger(input: string, signal?: AbortSignal) {
  const ledger = sequence(input)
  const source = root + '/' + ledger + '/transactions?limit=200&include_failed=true&order=asc'
  const rows = await page(source, signal)
  if (rows.length > 200) limit()
  if (rows.length === 200) {
    const cursor = rows.at(-1)?.paging_token
    if (typeof cursor !== 'string' || !/^[0-9]{1,32}$/.test(cursor)) incomplete()
    const probe = await page(source + '&cursor=' + cursor, signal)
    if (probe.length) limit()
  }
  const records = rows.map((row) => {
    const { hash, successful, envelope_xdr } = row
    if (
      row.ledger !== ledger ||
      typeof hash !== 'string' ||
      typeof successful !== 'boolean' ||
      typeof envelope_xdr !== 'string' ||
      !envelope_xdr
    )
      incomplete()
    return { hash, successful, envelope_xdr }
  })
  const date = rows[0]?.created_at
  const batch = {
    network: 'testnet',
    ledger,
    source,
    records,
    ...(typeof date === 'string' && { closedAt: date }),
  }
  try {
    const decoded = decodeBatch(batch)
    return { batch, decoded, report: analyze(decoded.calls) }
  } catch (error) {
    if (error instanceof InputError && error.code === 'BAD_INPUT') incomplete()
    throw error
  }
}
