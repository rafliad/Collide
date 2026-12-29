import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { threshold } from './policy.mjs'
import { report, summary } from './voting-report.mjs'

const root = 'experiments/voting/'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const file = (sha, name) => git('show', sha + ':' + root + name)

function revision(ref) {
  const sha = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
  const sources = git('ls-tree', '-r', '--name-only', sha, '--', root + 'src', root + 'build.rs')
  assert.equal(sources.trim(), root + 'src/lib.rs', 'Expected single-file voting contract')
  return { sha, source: file(sha, 'src/lib.rs') }
}

function capture(cwd, revision, baseSource) {
  const source = join(cwd, 'src/lib.rs')
  const trace = join(cwd, 'target/partitioned.txt')
  const wasm = join(cwd, 'guest/collide_voting.wasm')
  rmSync(trace, { force: true })
  rmSync(wasm, { force: true })
  writeFileSync(source, revision.source)
  execFileSync('stellar', ['contract', 'build', '--locked', '--features', 'partitioned', '--out-dir', 'guest'],
    { cwd, stdio: 'inherit' })
  // Compile only the base client and fixed test natively. The candidate runs as a Wasm guest.
  writeFileSync(source, baseSource)
  execFileSync('cargo', ['test', '--locked', '--test', 'workload', '--features', 'partitioned'], {
    cwd, stdio: 'inherit', env: { ...process.env, COLLIDE_VOTING_WASM: wasm },
  })
  return { sha: revision.sha, trace: readFileSync(trace, 'utf8') }
}

function run([left, right, ...extra]) {
  if (!left || !right || extra.length) throw new Error('Usage: npm run check:voting -- BASE HEAD')
  const value = process.env.COLLIDE_MAX_REGRESSION_PP
  const max = value ? threshold(value) : null
  const base = revision(left)
  const head = revision(right)
  const cwd = mkdtempSync(join(tmpdir(), 'collide-voting-'))
  try {
    mkdirSync(join(cwd, 'src'))
    mkdirSync(join(cwd, 'tests'))
    for (const name of ['Cargo.toml', 'Cargo.lock', 'tests/workload.rs']) {
      const data = file(base.sha, name)
      if (name !== 'tests/workload.rs')
        assert(data === file(head.sha, name), 'Dependency changes require a new matched harness')
      writeFileSync(join(cwd, name), data)
    }
    return report(capture(cwd, base, base.source), capture(cwd, head, base.source), max)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

const output = 'dist/voting-report.json'
try {
  rmSync(output, { force: true })
  const result = run(process.argv.slice(2))
  const markdown = summary(result)
  console.log(markdown)
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n')
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
  if (result.policy && !result.policy.passed) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## COLLIDE · incomplete workload\n\nComparison failed. See the build and validation logs.\n')
  process.exitCode = 2
}
