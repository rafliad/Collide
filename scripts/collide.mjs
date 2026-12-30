#!/usr/bin/env node
import { recommendations } from '../dist/core/advice.js'
import { budgets, evaluate, threshold } from './policy.mjs'
import { analyze, InputError } from '../dist/core/index.js'
import { writeFile } from 'node:fs/promises'
import { match, visual } from '../dist/stellar/visual.js'
import { metrics } from '../dist/core/compare.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import { capture, readJson } from './capture.mjs'

const usage = `COLLIDE · local Soroban footprint profiler
  collide discover C... [--json]\n  collide profile [C... | scenario.json] [--contract C...] [--out NEW_FOLDER] [--json]
  collide capture --simulate scenario.json | --receipts receipts.json | --recorded global|partitioned
  collide analyze workload.json [--json]
  collide compare baseline.json candidate.json [--html report.html] [--json]
  collide check baseline.json candidate.json --max-regression-pp N [--max-added-pairs N] [--max-extra-reads N] [--max-extra-writes N] [--json]
Capture always emits JSON. Exit 0 success, 1 above threshold, 2 invalid input or runtime error.`

const args = process.argv.slice(2)
const json = args.includes('--json')
if (json) args.splice(args.indexOf('--json'), 1)

function rate(metrics) {
  return metrics.conflictRate === null ? 'undefined' : (100 * metrics.conflictRate).toFixed(2) + '%'
}

function summary(data) {
  return data.conflictingPairs + '/' + data.possiblePairs + ' potential conflicts (' + rate(data) + ')'
}

async function run([command, ...files]) {
  if (command === '--help' && !files.length && !json) return usage
  if (command === 'discover' && files.length === 1)
    return (await import('./profile.mjs')).inspect(files[0], json)
  if (command === 'profile') return (await import('./profile.mjs')).profile(files, json)
  if (command === 'capture') return JSON.stringify(await capture(files))
  const check = command === 'check'
  let output
  if (command === 'compare' && files.length === 4 && files[2] === '--html') {
    output = files[3]
    if (!output.endsWith('.html')) throw new Error('Use a new .html path.')
    files.splice(2)
  }
  if (files.slice(0, 2).some(file => file.startsWith('--')))
    throw new Error(usage)
  if (command === 'analyze' && files.length === 1) {
    const batch = decodeBatch(await readJson(files[0]))
    const report = analyze(batch.calls)
    const data = metrics(report)
    const origin = batch.origin ?? batch.kind
    const hotspots = report.hotspots.slice(0, 10).map(item => ({
      ...item, label: batch.keys.get(item.key)?.label ?? item.key,
    }))
    const top = hotspots[0]
    const coverage = { received: batch.received, failed: batch.failed, other: batch.other }
    const advice = recommendations(report)
    if (json) return JSON.stringify({ origin, coverage, ...data, hotspots, advice })
    return [
      origin + ' · ' + data.nodes + '/' + batch.received + ' calls analyzed · ' + summary(data),
      top ? 'Top key ' + JSON.stringify(top.label) + ' affects ' + top.affectedPairs + ' pairs' : 'No contested keys',
      ...(top ? [advice[0].suggestion] : []),
    ].join('\n')
  }
  if (!(command === 'compare' && files.length === 2) &&
      !(check && files.length >= 4 && files[2] === '--max-regression-pp')) throw new Error(usage)
  const max = check ? threshold(files[3]) : null
  const caps = check ? budgets(files.slice(4)) : {}
  const matched = match(await readJson(files[0]), await readJson(files[1]))
  const { origins, data } = matched
  if (output) {
    const html = visual(matched)
    try { await writeFile(output, html, { flag: 'wx' }) }
    catch { throw new Error('Cannot write comparison. Choose a new .html file.') }
    console.error('Saved offline comparison to ' + JSON.stringify(output))
  }
  const { deltaPP, policy } = evaluate(data, max, caps)
  if (policy && !policy.passed) process.exitCode = 1
  if (json) return JSON.stringify({ ...data, origins, deltaPP, policy })
  const lines = [
    origins[0] + ' · ' + data.baseline.nodes + ' matched calls',
    summary(data.baseline) + ' → ' + summary(data.candidate),
    data.added.count + ' added, ' + data.removed.count + ' removed',
  ]
  const impact = data.impact
  lines.push(impact.gainedPeers + ' calls gained conflicting peers',
    'Entry changes · read-only ' + impact.readOnlyDelta + ' · writable ' + impact.writableDelta +
    ' · largest per-call increases ' + impact.maxReadOnlyIncrease + ' / ' + impact.maxWritableIncrease)
  for (const c of impact.calls.filter(c => c.added || c.removed || c.readOnlyDelta || c.writableDelta).slice(0, 5))
    lines.push(c.id + ' · peers +' + c.added + ' / −' + c.removed +
      ' · read-only Δ ' + c.readOnlyDelta + ' · writable Δ ' + c.writableDelta)
  for (const name of ['added', 'removed']) {
    const first = data[name].sample[0]
    if (first) lines.push('Example ' + name + ' pair ' + first.join(' / '))
  }
  if (deltaPP !== null) lines.push('Change ' + deltaPP.toFixed(6) + ' percentage points')
  for (const c of policy?.checks ?? [])
    lines.push((c.passed ? 'PASS' : 'FAIL') + ' · ' + c.name + ' ' + c.actual + ' (limit ' + c.limit + ')')
  if (policy) {
    const ratePassed = policy.ratePassed ?? policy.passed
    lines.push((ratePassed ? 'PASS' : 'FAIL') + ' · allowed increase ' + max + ' pp')
    if (policy.checks) lines.push(policy.passed ? 'PASS · all limits met' : 'FAIL · policy exceeded')
  }
  return lines.join('\n')
}

try {
  console.log(await run(args))
} catch (error) {
  const message = error instanceof InputError || error.constructor === Error ? error.message : 'Invalid input'
  console.error(json ? JSON.stringify({ error: message }) : message)
  process.exitCode = 2
}
