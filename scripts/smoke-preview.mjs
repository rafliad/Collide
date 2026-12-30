import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { withClient } from './mcp-client.mjs'

import { release } from './release.mjs'

const candidate = process.argv[2] === '--release' ? release() : null
const name = candidate?.manifest.name ?? 'collide-soroban-preview'
const cwd = mkdtempSync(join(tmpdir(), 'collide-install-'))
const archive = candidate ? './collide-release.tgz' : './collide-preview.tgz'
const start = join(cwd, 'tools/node_modules', name, 'scripts/start.mjs')
function run(status, ...args) {
  return execute(status, '', ...args)
}
function execute(status, input, ...args) {
  const result = spawnSync(process.execPath, args, { cwd, input, encoding: 'utf8',
    env: { ...process.env, NODE_PATH: '', npm_config_cache: join(cwd, 'cache') },
  })
  assert.equal(result.status, status, result.stderr || result.stdout)
  return result.stdout
}

try {
  copyFileSync(join('dist', archive), join(cwd, archive))
  const npm = process.env.npm_execpath
  const demo = run(0, npm, 'exec', '--yes', '--ignore-scripts', '--', archive, 'demo')
  assert.match(demo, /6 of 6 pairs conflict/)
  assert.match(demo, /0 of 6 pairs conflict/)
  assert.match(demo, /6 read-only entries instead of 3/)
  run(0, npm, 'install', '--ignore-scripts', '--no-audit', '--prefix', 'tools', archive)
  const root = join(cwd, 'tools/node_modules', name)
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.name, name)
  assert.equal(pkg.bin.collide, 'scripts/start.mjs')
  assert.equal(pkg.scripts, undefined)
  if (candidate) {
    assert.equal(pkg.name, '@collide-official/cli')
    assert.equal(pkg.private, undefined)
    assert.equal(pkg.publishConfig.access, 'public')
    assert.equal(pkg.version, candidate.manifest.version)
    const guide = readFileSync(join(root, 'README.md'), 'utf8')
    assert(guide.includes('npx --yes ' + candidate.spec + ' demo'))
    assert(guide.includes(JSON.stringify(candidate.spec) + ', "mcp"'))
    assert(!guide.includes('{{spec}}'))
    run(0, npm, 'publish', archive, '--dry-run', '--ignore-scripts', '--access', 'public')
  } else assert.equal(pkg.private, true)
  run(0, start, 'init')
  const fixture = new URL('./profile-rpc-fixture.mjs', import.meta.url).href
  const profile = ['--import', fixture, start, 'profile']
  const load = name => JSON.parse(readFileSync(join(cwd, name), 'utf8'))
  const [a, b] = load('collide-starter/before.scenario.json').calls
  const mock = join(cwd, 'tools/discovery-fixture.mjs')
  copyFileSync('scripts/discovery-fixture.mjs', mock)
  const auto = ['--import', pathToFileURL(mock).href]
  const listing = JSON.parse(run(0, ...auto, start, 'discover', a.contract, '--json'))
  assert.equal(listing.methods[0].name, 'vote')
  const inputs = ['vote', a.source, '', '', '7', 'y', ''].join('\n')
  const generated = JSON.parse(execute(0, inputs, ...auto, ...profile, a.contract, '--out', 'generated', '--json'))
  assert.equal(generated.advice[0].remainingPairs, 0)
  assert.equal(generated.conflictingPairs, 6)
  const replies = [a.contract, a.source, a.method, 'address u32', '',
    a.args[0].value, '-1', '7', '', b.args[0].value, '7', ''].join('\n')
  const result = JSON.parse(execute(0, replies, ...profile, '--json'))
  assert.equal(result.conflictingPairs, 1)
  assert.deepEqual(result.hotspots[0].pair, ['call000', 'call001'])
  assert.deepEqual(load('collide-profile/scenario.json').calls[0].args, a.args)
  assert.deepEqual(load('collide-profile/report.json'), result)
  const replay = 'collide-profile/scenario.json'
  run(2, ...profile, replay)
  run(2, ...profile, 'collide-profile/capture.json', '--out', 'bad')
  run(2, ...profile, replay, '--contract', 'invalid')
  const target = load('collide-starter/after.scenario.json').calls[0].contract
  run(0, ...profile, replay, '--contract', target, '--out', 'rerun')
  assert(load('rerun/scenario.json').calls.every(call => call.contract === target))
  assert.match(execute(0, '\n', ...profile, '--out', 'example'), /6\/6 potential conflicts/)
  const before = 'collide-starter/before.json'
  const after = 'collide-starter/after.json'
  const saved = readFileSync(join(cwd, before), 'utf8')
  run(2, start, 'init')
  assert.equal(readFileSync(join(cwd, before), 'utf8'), saved)
  assert.equal(JSON.parse(run(0, start, 'analyze', before, '--json')).conflictingPairs, 6)
  assert.equal(JSON.parse(run(0, start, 'capture', '--recorded', 'global')).calls.length, 4)
  run(1, start, 'check', after, before, '--max-regression-pp', '100', '--max-added-pairs', '0')
  run(1, start, 'check', 'collide-starter/swap-before.json', 'collide-starter/swap-after.json',
    '--max-regression-pp', '0', '--max-added-pairs', '0')
  run(0, start, 'compare', before, after, '--html', 'pairs.html')
  assert(readFileSync(join(cwd, 'pairs.html'), 'utf8').includes('6 removed'))
  run(2, start, 'compare', before, after, '--html', 'pairs.html')
  run(0, start, 'check', before, after, '--max-regression-pp', '0')
  run(1, start, 'check', after, before, '--max-regression-pp', '0')
  const config = JSON.parse(run(0, start, 'mcp-config')).mcpServers.collide
  assert.equal(config.args[0], join(cwd, 'tools/node_modules', name, 'dist/mcp/index.js'))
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
