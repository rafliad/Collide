import { readFile, stat } from 'node:fs/promises'
import { fromReceipts, simulateScenario } from '../dist/stellar/capture.js'
import { compareVotes } from '../dist/stellar/voting.js'
import votes from '../experiments/voting/testnet.json' with { type: 'json' }

async function run() {
  const [mode, file, ...extra] = process.argv.slice(2)
  if (mode === '--recorded' && !extra.length && (file === 'global' || file === 'partitioned')) {
    const layout = votes[file]
    compareVotes(layout)
    // Match voters by public account, independent of receipt order.
    const captured = fromReceipts(layout.votes.map((vote, i) => ({ ...vote, id: 'vote' + i })))
    for (const call of captured.calls) call.id = call.source
    return captured
  }
  if (!extra.length && file && (mode === '--simulate' || mode === '--receipts')) {
    const info = await stat(file)
    if (!info.isFile() || info.size > 5 * 1024 * 1024) throw new Error('Expected a file up to 5 MiB')
    let data
    try { data = JSON.parse(await readFile(file, 'utf8')) }
    catch { throw new Error('Cannot read input JSON') }
    if (mode === '--simulate') return simulateScenario(data)
    if (!Array.isArray(data) || !data.length || data.length > 200) throw new Error('Expected 1–200 receipts')
    return fromReceipts(data)
  }
  throw new Error('Use --recorded global|partitioned, --receipts receipts.json or --simulate scenario.json')
}

try {
  console.log(JSON.stringify(await run()))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
