import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { withClient } from './mcp-client.mjs'

const cwd = mkdtempSync(join(tmpdir(), 'collide-install-'))
const archive = './collide-preview.tgz'
const start = join(cwd, 'tools/node_modules/collide-soroban-preview/scripts/start.mjs')
function run(status, ...args) {
  const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8',
    env: { ...process.env, NODE_PATH: '', npm_config_cache: join(cwd, 'cache') },
  })
  assert.equal(result.status, status, result.stderr || result.stdout)
  return result.stdout
}

try {
  copyFileSync('dist/collide-preview.tgz', join(cwd, archive))
  const npm = process.env.npm_execpath
  const demo = run(0, npm, 'exec', '--yes', '--ignore-scripts', '--', archive, 'demo')
  assert.match(demo, /6 of 6 pairs conflict/)
  assert.match(demo, /0 of 6 pairs conflict/)
  assert.match(demo, /6 read-only entries instead of 3/)
  run(0, npm, 'install', '--ignore-scripts', '--no-audit', '--prefix', 'tools', archive)
  run(0, start, 'init')
  const before = 'collide-starter/before.json'
  const after = 'collide-starter/after.json'
  const saved = readFileSync(join(cwd, before), 'utf8')
  run(2, start, 'init')
  assert.equal(readFileSync(join(cwd, before), 'utf8'), saved)
  assert.equal(JSON.parse(run(0, start, 'analyze', before, '--json')).conflictingPairs, 6)
  assert.equal(JSON.parse(run(0, start, 'capture', '--recorded', 'global')).calls.length, 4)
  run(0, start, 'check', before, after, '--max-regression-pp', '0')
  run(1, start, 'check', after, before, '--max-regression-pp', '0')
  const config = JSON.parse(run(0, start, 'mcp-config')).mcpServers.collide
  assert.equal(config.args[0], join(cwd, 'tools/node_modules/collide-soroban-preview/dist/mcp/index.js'))
  for (const launch of [config, { command: process.execPath, args: [start, 'mcp'] }]) {
    await withClient(async call => {
      const result = await call('compare_batches', {
        baseline: { kind: 'voting', layout: 'global' },
        candidate: { kind: 'voting', layout: 'partitioned' },
      })
      assert.equal(result.removed.count, 3750)
    }, undefined, launch)
  }
  console.log('Standalone demo, starter, capture, policy and both MCP launch paths passed.')
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
