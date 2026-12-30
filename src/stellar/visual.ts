import { analyze, InputError, type Report } from '../core/index.js'
import { compareBatches } from '../core/compare.js'
import { recommendations } from '../core/advice.js'
import { capture } from './capture-schema.js'
import { decodeBatch, type Batch } from './decode.js'

export function match(left: unknown, right: unknown) {
  const before = decodeBatch(left)
  const after = decodeBatch(right)
  const origins = [before.origin ?? before.kind, after.origin ?? after.kind]
  if (origins.includes('testnet') || origins[0] !== origins[1])
    throw new InputError('BAD_INPUT', 'Use two synthetic workloads or two captures of the same origin')
  const data = compareBatches(before.calls, after.calls)
  if (before.kind === 'capture') {
    const signature = (input: unknown) => new Map(capture.parse(input).calls.map(c =>
      [c.id, JSON.stringify([c.method, c.source, c.argsXdr])]))
    const old = signature(left)
    for (const [id, call] of signature(right))
      if (old.get(id) !== call) throw new InputError('BAD_INPUT', 'Match methods, sources and arguments for each call ID.')
  }
  return { before, after, origins, data }
}

function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Both matrices use the same lexicographic ID order. Each unordered pair has two cells.
export function visual({ before, after, origins, data }: ReturnType<typeof match>) {
  const ids = before.calls.map(c => c.id).sort()
  const index = new Map(ids.map((id, i) => [id, i]))
  const n = ids.length
  if (n < 2) throw new Error('Choose at least two calls per workload.')
  const a = analyze(before.calls)
  const b = analyze(after.calls)
  const pairs = (report: Report) => new Set(report.edges.map(e => JSON.stringify(e.pair)))
  const keyName = (batch: Batch, key: string) => escape(batch.keys.get(key)?.label ?? key)
  function panel(name: string, batch: Batch, report: Report, other: Report, color: string) {
    const existing = pairs(other)
    const grid = n <= 24 ? ids.map((_, i) => 'M0 ' + i + 'h' + n + 'M' + i + ' 0v' + n).join('') : ''
    const paths = ['', '']
    for (const { pair } of report.edges) {
      const x = index.get(pair[0])!
      const y = index.get(pair[1])!
      const slot = existing.has(JSON.stringify(pair)) ? 0 : 1
      paths[slot] += 'M' + x + ' ' + y + 'h1v1h-1ZM' + y + ' ' + x + 'h1v1h-1Z'
    }
    const reads = batch.calls.reduce((sum, c) => sum + c.readOnly.length, 0)
    const writes = batch.calls.reduce((sum, c) => sum + c.readWrite.length, 0)
    const rate = (100 * report.conflictingPairs / data.baseline.possiblePairs).toFixed(1)
    return `<section><b>${name}</b><h2>${report.conflictingPairs} <small>· ${rate}%</small></h2>
      <svg role="img" aria-label="${name} conflicts" viewBox="0 0 ${n} ${n}">
        <path fill="#8496bb" d="${paths[0]}"/><path fill="${color}" d="${paths[1]}"/>
        <path stroke="#253247" stroke-width="0.04" d="${grid}"/>
      </svg>${reads} read-only · ${writes} writable</section>`
  }
  function review() {
    const { impact } = data
    function neighbors(report: Report) {
      const map = new Map(ids.map(id => [id, new Set<string>()]))
      for (const { pair: [x, y] } of report.edges) {
        map.get(x)!.add(y)
        map.get(y)!.add(x)
      }
      return map
    }
    const old = neighbors(a)
    const next = neighbors(b)
    const signed = (v: number) => v > 0 ? '+' + v : String(v)
    const rows = impact.calls.filter(c => c.added || c.removed || c.readOnlyDelta || c.writableDelta)
    const peers = (label: string, from: Set<string>, other: Set<string>) => {
      const names = Array.from(from).filter(id => !other.has(id))
      return names.length ? '<p>' + label + ' · ' + names.map(escape).join(', ') + '</p>' : ''
    }
    return `<h3>Call impact</h3>
      <p>${impact.gainedPeers} of ${n} calls gained conflicting peers.
      Entry changes across calls · ${signed(impact.readOnlyDelta)} read-only · ${signed(impact.writableDelta)} writable.</p>
      <small>Largest increases on any call · +${impact.maxReadOnlyIncrease} read-only · +${impact.maxWritableIncrease} writable.
      Both endpoints list each changed pair. Unchanged peer sets with equal entry counts are hidden.</small>` +
      rows.map(c => {
        const left = old.get(c.id)!
        const right = next.get(c.id)!
        return `<details><summary>${escape(c.id)} · <span class="gain">+${c.added}</span> / <span class="loss">−${c.removed}</span> peers</summary>
          <p>${c.retained} retained · ${signed(c.readOnlyDelta)} read-only · ${signed(c.writableDelta)} writable</p>
          ${peers('New peers', right, left)}${peers('Lost peers', left, right)}</details>`
      }).join('')
  }
  function changes(label: string, diff: typeof data.added, report: Report, batch: Batch) {
    if (!diff.count) return ''
    const edges = new Map(report.edges.map(e => [JSON.stringify(e.pair), e]))
    return `<details open><summary>${label} pairs${diff.truncated ? ' · first 10' : ''}</summary>` +
      diff.sample.map(pair => {
        const edge = edges.get(JSON.stringify(pair))!
        return '<p>' + escape(pair.join(' / ')) + ' · ' +
          edge.keys.slice(0, 3).map(k => keyName(batch, k)).join(', ') +
          (edge.keys.length > 3 ? ' …' : '') + '</p>'
      }).join('') + '</details>'
  }
  function advice(batch: Batch, report: Report, side: string) {
    const h = recommendations(report)[0]
    if (!h) return ''
    return `<p><b>${side} · ${keyName(batch, h.key)}</b> affects ${h.affectedPairs} pairs.
      Ignoring it alone leaves ${h.remainingPairs}. ${escape(h.suggestion)}</p>`
  }
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
  <meta name="viewport" content="width=device-width, initial-scale=1"><title>COLLIDE comparison</title>
  <style>
  body{background:#080e19;color:#c3cfe6;color-scheme:dark;font:14px/1.55 system-ui;margin:0 auto;padding:16px;max-width:740px;overflow-wrap:anywhere}
  main{display:grid;grid-template-columns:1fr 1fr;gap:12px}section{padding:12px;background:#131d30;border-radius:12px}
  svg{width:100%;max-width:240px;background:#080e19;display:block;margin:10px auto}
  h2{margin:0;color:white;font-size:clamp(18px,4vw,28px)}small{font-size:14px;color:#b5c5df}
  b,summary{color:#fff}summary{cursor:pointer}details{border-top:1px solid #344259;padding:10px 0}
  .gain{color:#ff986e}.loss{color:#66e4c4}h3{margin-bottom:0}small{display:block;margin-bottom:10px}h2 small{display:inline}
  p{margin:10px 0}details p{font:13px/1.5 monospace}
  </style><body><b>COLLIDE · ${origins[0]} · ${n} calls</b>
  <p><span style="color:#66e4c4">${data.removed.count} removed</span> · <span style="color:#ff986e">${data.added.count} added</span> · ${a.conflictingPairs - data.removed.count} retained</p>
  <main>${panel('Before', before, a, b, '#66e4c4')}${panel('After', after, b, a, '#ff986e')}</main>
  <p>Rows and columns follow sorted call IDs. Colored cells mirror each conflicting pair. Blue-gray pairs persist. Access counts sum entries across calls.</p>
  ${review()}
  ${changes('Added', data.added, b, after)}${changes('Removed', data.removed, a, before)}
  ${advice(after, b, 'After')}${advice(before, a, 'Before')}
  <details><summary>Axis order</summary>${escape(ids.join(' · '))}</details>
  <small>Potential conflict counts only. Verify equivalent workloads and state before drawing conclusions. Reprofile any proposed change.</small></body></html>`
}
