import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { withClient } from './mcp-client.mjs'

const cwd = mkdtempSync(join(tmpdir(), 'collide-'))
const path = name => fileURLToPath(new URL('../' + name + '.json', import.meta.url))
const cli = fileURLToPath(new URL('./collide.mjs', import.meta.url))
function run(status, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' })
  assert.equal(result.status, status, result.stderr || result.stdout)
  if (status === 2) {
    assert.equal(result.stdout, '')
    assert.ok(JSON.parse(result.stderr).error)
    return
  }
  return JSON.parse(result.stdout)
}

try {
  await withClient(async call => {
    for (const [left, right] of [
      ['experiments/voting/examples/global', 'experiments/voting/examples/partitioned'],
      ['fixtures/captures/global-votes', 'fixtures/captures/partitioned-votes'],
    ]) {
      const [baseline, candidate] = [left, right].map(name => JSON.parse(readFileSync(path(name), 'utf8')))
      const expected = await call('compare_batches', { baseline, candidate })
      const result = run(0, 'compare', path(left), path(right))
      for (const key of ['baseline', 'candidate', 'added', 'removed', 'deltaPairs', 'origins', 'impact'])
        assert.deepEqual(result[key], expected[key])
    }
  })
  const left = path('fixtures/captures/global-votes')
  const right = path('fixtures/captures/partitioned-votes')
  const single = path('fixtures/captures/global-live')
  assert.equal(run(0, 'capture', '--recorded', 'global').origin, 'recorded')
  assert.equal(run(0, 'analyze', single).conflictRate, null)
  assert.equal(run(0, 'analyze', left).hotspots[0].affectedPairs, 6)
  const flag = '--max-regression-pp'
  assert.equal(run(0, 'check', left, right, flag, '0').policy.passed, true)
  assert.equal(run(1, 'check', right, left, flag, '99.9999').policy.passed, false)
  assert.equal(run(0, 'check', right, left, flag, '100').deltaPP, 100)
  const check = ['check', path('examples/swap-before'), path('examples/swap-after'), flag, '0']
  assert.equal(run(0, ...check).deltaPP, 0)
  const caps = ['--max-added-pairs', '--max-extra-reads', '--max-extra-writes']
  for (const cap of caps) {
    const policy = run(1, ...check, cap, '0').policy
    assert.equal(policy.ratePassed, true)
    assert.equal(policy.checks[0].actual, 1)
  }
  assert.equal(run(0, ...check, ...caps.flatMap(k => [k, '1'])).policy.passed, true)
  for (const bad of [[], ['-1'], ['0.5'], ['0', caps[0], '1']])
    run(2, ...check, caps[0], ...bad)
  run(2, ...check, '--unknown', '0')
  run(2, 'check', single, single, flag, '0')
  run(2, 'check', left, right, flag, 'NaN')
  run(2, 'check', left, right)
  run(2, 'compare', left, path('experiments/voting/examples/global'))
  const changed = JSON.parse(readFileSync(right, 'utf8'))
  changed.calls[0].id = 'other'
  writeFileSync(join(cwd, 'other.json'), JSON.stringify(changed))
  run(2, 'check', left, 'other.json', flag, '100')
  run(2, 'analyze', 'missing.json')
  console.log('CLI and stdio MCP agree on both workloads. Exit codes 0, 1 and 2 verified.')
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
