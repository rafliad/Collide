import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('.', import.meta.url))
for (const layout of ['global', 'partitioned']) {
  const flags = layout === 'global' ? [] : ['--features', 'partitioned']
  const dir = 'target/' + layout
  execFileSync('stellar', ['contract', 'build', '--locked', '--out-dir', dir, ...flags], {
    cwd, stdio: 'inherit',
  })
  const wasm = new URL(dir + '/collide_voting.wasm', import.meta.url)
  execFileSync('cargo', ['test', '--locked', '--test', 'workload', ...flags], {
    cwd, stdio: 'inherit',
    env: { ...process.env, COLLIDE_VOTING_WASM: fileURLToPath(wasm) },
  })
}
await import('./compare.mjs')
