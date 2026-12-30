import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import project from '../package.json' with { type: 'json' }

import { release } from './release.mjs'

const candidate = process.argv[2] === '--release' ? release() : null
const metadata = candidate?.manifest ?? {
  name: 'collide-soroban-preview', version: '0.1.0-preview.4', private: true,
}
const stage = mkdtempSync(join(tmpdir(), 'collide-pack-'))
const output = candidate ? 'dist/collide-release.tgz' : 'dist/collide-preview.tgz'
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
  cwd: stage, stdio: 'inherit',
})

try {
  rmSync(output, { force: true })
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json',
    '--outDir', join(stage, 'dist')], { stdio: 'inherit' })
  for (const path of ['scripts', 'fixtures/captures', 'experiments/voting/examples', 'examples'])
    mkdirSync(join(stage, path), { recursive: true })
  for (const path of [
    'LICENSE', 'THIRD-PARTY-NOTICES.txt', 'package-lock.json', 'fixtures/ledger.json',
    'scripts/profile.mjs', 'scripts/start.mjs', 'scripts/capture.mjs', 'scripts/collide.mjs', 'scripts/policy.mjs',
    'examples/swap-before.json', 'examples/swap-after.json',
    'scripts/mcp-config.mjs', 'experiments/voting/testnet.json',
    ...['global', 'partitioned'].flatMap(layout => [
      'experiments/voting/examples/' + layout + '.json', 'examples/' + layout + '-scenario.json',
      'fixtures/captures/' + layout + '-votes.json', 'fixtures/captures/' + layout + '-live.json',
    ]),
  ]) copyFileSync(path, join(stage, path))
  if (candidate) {
    const guide = readFileSync('scripts/npm-readme.md', 'utf8').replaceAll('{{spec}}', candidate.spec)
    for (const path of ['README.md', 'examples/README.md']) writeFileSync(join(stage, path), guide)
  } else {
    copyFileSync('docs/starter.md', join(stage, 'examples/README.md'))
    copyFileSync('docs/preview.md', join(stage, 'README.md'))
  }
  const runtime = ['@modelcontextprotocol/sdk', '@stellar/stellar-sdk', 'zod']
  writeFileSync(join(stage, 'package.json'), JSON.stringify({
    ...metadata, type: 'module',
    license: project.license, engines: project.engines, bin: { collide: 'scripts/start.mjs' },
    dependencies: Object.fromEntries(runtime.map(name => [name, project.dependencies[name]])),
    overrides: project.overrides,
    files: ['dist/core', 'dist/stellar', 'dist/mcp', 'scripts', 'examples', 'experiments',
      'fixtures', 'npm-shrinkwrap.json', 'THIRD-PARTY-NOTICES.txt'],
  }, null, 2))
  npm('install', '--package-lock-only', '--offline', '--ignore-scripts', '--no-audit', '--no-fund')
  npm('shrinkwrap')
  npm('pack', '--ignore-scripts', '--silent')
  mkdirSync('dist', { recursive: true })
  const stem = metadata.name.replace(/^@/, '').replace('/', '-')
  copyFileSync(join(stage, stem + '-' + metadata.version + '.tgz'), output)
  if (!candidate && process.argv.includes('--web')) copyFileSync(output, 'dist/web/collide-preview.tgz')
  console.log(output)
} finally {
  rmSync(stage, { recursive: true, force: true })
}
