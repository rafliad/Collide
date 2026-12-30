#!/usr/bin/env node
import { mkdir, copyFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'

const [action, ...args] = process.argv.slice(2)

async function demo() {
  const { decodeBatch } = await import('../dist/stellar/decode.js')
  const { analyze } = await import('../dist/core/index.js')
  const { compareBatches } = await import('../dist/core/compare.js')
  const load = async name => decodeBatch((await import('../fixtures/captures/' + name + '.json', { with: { type: 'json' } })).default)
  const before = await load('global-votes')
  const after = await load('partitioned-votes')
  const result = compareBatches(before.calls, after.calls)
  const shared = analyze(before.calls).hotspots[0]
  const key = before.keys.get(shared.key).label
  const pair = result.removed.sample[0]
  const reads = async name => (await load(name + '-live')).calls[0].readOnly.length
  console.log([
    'COLLIDE    /    Voting on Stellar Testnet    /    Saved simulations',
    '',
    'Why would votes from different accounts compete?',
    '',
    '  Shared counter     ' + result.baseline.conflictingPairs + ' of ' + result.baseline.possiblePairs + ' pairs conflict',
    '  Four counters      ' + result.candidate.conflictingPairs + ' of ' + result.candidate.possiblePairs + ' pairs conflict',
    '',
    'Both ' + pair[0] + ' and ' + pair[1] + ' request write access to ' + key + '.',
    'After partitioning, these two votes use different counters.',
    'The trade-off is that total(7) needs ' + await reads('partitioned') + ' read-only entries instead of ' + await reads('global') + '.',
    '',
    'These voters were chosen to cover four partitions. Other voters can still',
    'overlap. These results describe potential conflicts. They cannot predict speed.',
    '',
    'Next, use profile for live Testnet calls or init for editable scenarios.',
    'Use --help for local analysis, regression checks and MCP setup.',
  ].join('\n'))
}

async function init() {
  const folder = 'collide-starter'
  await mkdir(folder)
  for (const [source, target] of [
    ['examples/global-scenario.json', 'before.scenario.json'],
    ['examples/partitioned-scenario.json', 'after.scenario.json'],
    ['fixtures/captures/global-votes.json', 'before.json'],
    ['fixtures/captures/partitioned-votes.json', 'after.json'],
    ['examples/swap-before.json', 'swap-before.json'],
    ['examples/swap-after.json', 'swap-after.json'],
    ['examples/README.md', 'README.md'],
  ]) {
    await copyFile(new URL('../' + source, import.meta.url), join(folder, target), constants.COPYFILE_EXCL)
  }
  console.log('Created collide-starter with two saved captures, two editable scenarios and a synthetic pair swap. See collide-starter/README.md.')
}

try {
  if (action === '--help' && !args.length) {
    console.log('COLLIDE · Node 24\n  collide demo          Run a saved Testnet comparison offline\n  collide init          Create a new collide-starter directory\n  collide mcp           Start the local stdio MCP server\n  collide mcp-config    Print client JSON for this installation\n')
    await import('./collide.mjs')
  } else if (!args.length && (!action || action === 'demo')) await demo()
  else if (!args.length && action === 'init') await init()
  else if (!args.length && action === 'mcp') await import('../dist/mcp/index.js')
  else if (!args.length && action === 'mcp-config') await import('./mcp-config.mjs')
  else await import('./collide.mjs')
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'collide-starter already exists. Choose a fresh directory.' : error.message)
  process.exitCode = 2
}
