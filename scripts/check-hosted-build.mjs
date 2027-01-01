import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
for (const name of ['latest', 'ledger', 'mcp']) {
  const folder = name === 'mcp' ? 'api' : 'api/testnet'
  const entry = resolve(folder, name + '.ts')
  // Match the Vercel Node builder: find the nearest config, then extend it
  // from a temporary project outside the repository's node_modules tree.
  let directory = dirname(entry)
  while (!existsSync(join(directory, 'tsconfig.json'))) {
    const parent = dirname(directory)
    assert.notEqual(parent, directory, 'Missing function tsconfig')
    directory = parent
  }
  const temp = mkdtempSync(join(tmpdir(), 'collide-hosted-build-'))
  try {
    const config = join(temp, 'tsconfig.json')
    const outDir = join(temp, 'output')
    writeFileSync(config, JSON.stringify({
      extends: join(directory, 'tsconfig.json'),
      compilerOptions: {
        rootDir: root, outDir, noCheck: true, noEmit: false,
        sourceMap: true, inlineSources: true, rewriteRelativeImportExtensions: true,
      },
      files: [entry], include: [], exclude: [],
    }))
    const result = spawnSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '-p', config], { stdio: 'inherit' })
    assert.equal(result.status, 0, 'Isolated TypeScript compilation failed for ' + name)
    writeFileSync(join(outDir, 'package.json'), '{"type":"module"}')
    if (name === 'mcp') symlinkSync(resolve('node_modules'), join(temp, 'node_modules'), 'junction')
    const { default: handler } = await import(pathToFileURL(join(outDir, folder, name + '.js')))
    const response = await handler.fetch(new Request('https://collide.example/api/testnet/' + name + '?invalid=1'))
    if (name === 'mcp') {
      assert([405, 503].includes(response.status))
      console.log('Isolated MCP entry loaded.')
      continue
    }
    assert.equal(response.status, 400)
    assert.equal((await response.json()).error.code, 'BAD_INPUT')
    console.log('Isolated hosted compilation and execution passed: ' + name)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
