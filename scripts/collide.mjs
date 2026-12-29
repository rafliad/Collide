#!/usr/bin/env node
import { analyze, InputError } from '../dist/core/index.js'
import { compareBatches, metrics } from '../dist/core/compare.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import { capture, readJson } from './capture.mjs'

const usage = `COLLIDE · local Soroban footprint profiler
  collide capture --simulate scenario.json | --receipts receipts.json | --recorded global|partitioned
  collide analyze workload.json [--json]
  collide compare baseline.json candidate.json [--json]
  collide check baseline.json candidate.json --max-regression-pp N [--json]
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

function threshold(value) {
  if (!value || !/^\d{1,3}(\.\d{1,4})?$/.test(value) || Number(value) > 100)
    throw new Error('Expected 0–100 percentage points with up to four decimal places')
  return Number(value)
}

async function run([command, ...files]) {
  if (command === '--help' && !files.length && !json) return usage
  if (command === 'capture') return JSON.stringify(await capture(files))
  const check = command === 'check'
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
    if (json) return JSON.stringify({ origin, coverage, ...data, hotspots })
    return [
      origin + ' · ' + data.nodes + '/' + batch.received + ' calls analyzed · ' + summary(data),
      top ? 'Top key ' + JSON.stringify(top.label) + ' affects ' + top.affectedPairs + ' pairs' : 'No contested keys',
    ].join('\n')
  }
  if (!(command === 'compare' && files.length === 2) &&
      !(check && files.length === 4 && files[2] === '--max-regression-pp')) throw new Error(usage)
  const max = check ? threshold(files[3]) : null
  const before = decodeBatch(await readJson(files[0]))
  const after = decodeBatch(await readJson(files[1]))
  const origins = [before.origin ?? before.kind, after.origin ?? after.kind]
  if (origins.includes('testnet') || origins[0] !== origins[1])
    throw new Error('Use two synthetic workloads or two captures of the same origin')
  const data = compareBatches(before.calls, after.calls)
  const pairs = data.baseline.possiblePairs
  const deltaPP = pairs ? data.deltaPairs * 100 / pairs : null
  if (check && !pairs) throw new Error('Checking a rate requires at least two matched calls')
  // Compare integers so equality at the configured decimal boundary always passes.
  const passed = !check || data.deltaPairs * 1000000 <= Math.round(max * 10000) * pairs
  if (!passed) process.exitCode = 1
  const policy = check ? { maxRegressionPP: max, passed } : undefined
  if (json) return JSON.stringify({ ...data, origins, deltaPP, policy })
  const lines = [
    origins[0] + ' · ' + data.baseline.nodes + ' matched calls',
    summary(data.baseline) + ' → ' + summary(data.candidate),
    data.added.count + ' added, ' + data.removed.count + ' removed',
  ]
  for (const name of ['added', 'removed']) {
    const first = data[name].sample[0]
    if (first) lines.push('Example ' + name + ' pair ' + first.join(' / '))
  }
  if (deltaPP !== null) lines.push('Change ' + deltaPP.toFixed(6) + ' percentage points')
  if (check) lines.push((passed ? 'PASS' : 'FAIL') + ' · allowed increase ' + max + ' pp')
  return lines.join('\n')
}

try {
  console.log(await run(args))
} catch (error) {
  const message = error instanceof InputError || error.constructor === Error ? error.message : 'Invalid input'
  console.error(json ? JSON.stringify({ error: message }) : message)
  process.exitCode = 2
}
