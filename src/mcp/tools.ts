import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import globalVotes from '../../experiments/voting/examples/global.json' with { type: 'json' }
import partitionedVotes from '../../experiments/voting/examples/partitioned.json' with { type: 'json' }
import { match } from '../stellar/visual.js'
import { recommendations } from '../core/advice.js'
import fixture from '../../fixtures/ledger.json' with { type: 'json' }
import { analyze, excludeKey, InputError, type Report } from '../core/index.js'
import { decodeBatch, type Batch } from '../stellar/decode.js'
import { domainError } from '../stellar/errors.js'
import { fetchLedger } from '../stellar/horizon.js'
import { parse, type Source } from './schema.js'

function workload(source: Source) {
  if (source.kind === 'voting')
    return source.layout === 'global' ? globalVotes : partitionedVotes
  return source.kind === 'example' ? fixture : source
}

async function resolve(source: Source, signal?: AbortSignal) {
  if (source.kind === 'ledger') {
    const { decoded, report } = await fetchLedger(String(source.sequence), signal)
    return { decoded, report, route: '/?ledger=' + source.sequence }
  }
  const decoded = decodeBatch(workload(source))
  const route = source.kind === 'example' ? '/?example=' + decoded.ledger : null
  return { decoded, report: analyze(decoded.calls), route }
}

async function browserUrl(route: string | null) {
  const origin = process.env.COLLIDE_WEB_ORIGIN
  if (!route || !origin || !/^http:\/\/(localhost|127\.0\.0\.1)(:[1-9]\d{0,4})?\/?$/.test(origin))
    return undefined
  try {
    const base = new URL(origin)
    const response = await fetch(new URL('/api/health', base), {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(750),
    })
    if (response.ok && response.headers.get('x-collide') === 'ready') return base.origin + route
  } catch {
    // A local web server is optional. Relative routes work without it.
  }
  return undefined
}

const size = (value: unknown) => Buffer.byteLength(JSON.stringify(value))
const counts = ({ nodes, conflictingPairs, isolated, contestedKeys }: Report) => ({
  nodes,
  conflictingPairs,
  isolated,
  contestedKeys,
})

function summarize(batch: Batch, original: Report, key?: string) {
  const result = key === undefined ? original : excludeKey(batch.calls, key)
  const { received, failed, other } = batch
  const hotspots: Report['hotspots'] = []
  const edges: Report['edges'] = []
  // Keep each example edge complete. Omit whole entries rather than hide some of its causes.
  let remaining = 60 * 1024
  for (const item of result.hotspots.slice(0, 10)) {
    remaining -= size(item) + 1
    if (remaining < 0) break
    hotspots.push(item)
  }
  for (const edge of result.edges.slice(0, 10)) {
    remaining -= size(edge) + 1
    if (remaining < 0) break
    edges.push(edge)
  }
  const truncated = hotspots.length < result.hotspots.length || edges.length < result.edges.length
  return {
    received,
    failed,
    other,
    ...counts(result),
    advice: recommendations(result).map(({ key, ...item }) => ({
      ...item, hotspotIndex: result.hotspots.findIndex(h => h.key === key),
    })),
    hotspots,
    edges,
    truncated,
    ...(key !== undefined && {
      before: counts(original),
      after: counts(result),
      removedPairs: original.conflictingPairs - result.conflictingPairs,
    }),
  }
}

function inspect(batch: Batch, report: Report, left: string, right: string, offset = 0) {
  const a = batch.calls.find((call) => call.id === left)
  const b = batch.calls.find((call) => call.id === right)
  if (!a || !b) throw new InputError('BAD_INPUT', 'Endpoint is absent from the eligible calls.')
  const [first, second] = [left, right].sort()
  const reasons = report.edges.find((e) => e.pair[0] === first && e.pair[1] === second)?.keys ?? []
  if (offset > reasons.length) throw new InputError('BAD_INPUT', 'Offset exceeds the number of causes.')
  const keys = []
  let remaining = 60 * 1024
  for (const key of reasons.slice(offset, offset + 32)) {
    const cause = {
      key,
      leftMode: a.readWrite.includes(key) ? 'W' : 'R',
      rightMode: b.readWrite.includes(key) ? 'W' : 'R',
    }
    remaining -= size(cause) + 1
    if (remaining < 0) break
    keys.push(cause)
  }
  if (!keys.length && offset < reasons.length)
    throw new InputError('LIMIT', 'One cause exceeds the response budget.')
  const end = offset + keys.length
  return {
    left,
    right,
    overlap: reasons.length > 0,
    totalKeys: reasons.length,
    keys,
    offset,
    nextOffset: end < reasons.length ? end : null,
    truncated: end < reasons.length,
  }
}

function ranked(report: Report, offset: number) {
  if (offset > report.hotspots.length) throw new InputError('BAD_INPUT', 'Offset exceeds hotspot count.')
  const hotspots = []
  let remaining = 60 * 1024
  for (const item of report.hotspots.slice(offset, offset + 25)) {
    remaining -= size(item) + 1
    if (remaining < 0) break
    hotspots.push(item)
  }
  const end = offset + hotspots.length
  const truncated = end < report.hotspots.length
  if (truncated && !hotspots.length) throw new InputError('LIMIT', 'One key exceeds the response budget.')
  return { ...counts(report), hotspots, offset, nextOffset: truncated ? end : null, truncated }
}

export async function execute(
  name: string,
  input: unknown,
  signal?: AbortSignal,
): Promise<CallToolResult> {
  try {
    const args = parse(name, input)
    if ('baseline' in args) {
      const { data, origins } = match(workload(args.baseline), workload(args.candidate))
      const kind = origins.every(value => value === 'synthetic') ? 'synthetic' : 'workload'
      const text = `Comparison (${origins.join(' → ')}): ${data.baseline.conflictingPairs} → ${data.candidate.conflictingPairs} potential conflicting pairs. ${data.added.count} added, ${data.removed.count} removed. ${data.impact.gainedPeers} calls gained conflicting peers. This does not measure throughput.`
      return { content: [{ type: 'text', text }], structuredContent: { ...data, kind, origins } }
    }
    const { decoded, report, route } = await resolve(args.source, signal)
    const data =
      'left' in args
        ? inspect(decoded, report, args.left, args.right, args.offset)
        : 'rankOffset' in args
          ? ranked(report, args.rankOffset)
          : summarize(decoded, report, 'excludeKey' in args ? args.excludeKey : undefined)
    const url = await browserUrl(route)
    const capture = decoded.kind === 'capture'
    const summary =
      'overlap' in data
        ? data.overlap
          ? data.totalKeys + ' contributing keys. W includes read permission.'
          : 'No footprint conflict.'
        : data.nodes +
          ' eligible calls, ' +
          data.conflictingPairs +
          ' conflicting pairs, ' +
          data.contestedKeys +
          ' contested keys.' +
          ('before' in data && data.before ? ' Hypothetical exclusion removed ' + data.removedPairs + ' pairs.' : '')
    const text =
      (capture ? 'Unverified Testnet capture (' + decoded.origin + '). ' : '') +
      (args.source.kind === 'voting' ? 'Synthetic voting example (' + args.source.layout + '). ' : '') +
      summary +
      (data.truncated ? ' Results truncated.' : '') +
      ' ' +
      (url ?? route ?? (args.source.kind === 'voting' ? 'Open Voting in COLLIDE.' : 'Use Import JSON with the same source.'))
    const result: CallToolResult = {
      content: [{ type: 'text', text }],
      structuredContent: { ...data, ...(capture && { origin: decoded.origin }), route, ...(url && { url }) },
    }
    if (size(result) >= 64 * 1024) throw new InputError('LIMIT', 'Response exceeds 64 KiB.')
    return result
  } catch (cause) {
    const error = domainError(cause)
    return {
      isError: true,
      content: [{ type: 'text', text: error.message }],
      structuredContent: { error },
    }
  }
}
