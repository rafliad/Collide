import { readFile, stat } from 'node:fs/promises'
import { fromReceipts, simulateScenario } from '../dist/stellar/capture.js'
import { compareVotes } from '../dist/stellar/voting.js'
import votes from '../experiments/voting/testnet.json' with { type: 'json' }

export async function readJson(file) {
  try {
    const info = await stat(file)
    if (info.isFile() && info.size <= 5 * 1024 * 1024)
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file)))
  } catch {
    throw new Error('Cannot read input JSON')
  }
  throw new Error('Expected a file up to 5 MiB')
}

export async function capture([mode, file, ...extra]) {
  if (mode === '--recorded' && !extra.length && (file === 'global' || file === 'partitioned')) {
    const layout = votes[file]
    compareVotes(layout)
    // Match voters by public account, independent of receipt order.
    const captured = fromReceipts(layout.votes.map((vote, i) => ({ ...vote, id: 'vote' + i })))
    for (const call of captured.calls) call.id = call.source
    return captured
  }
  if (!extra.length && file && (mode === '--simulate' || mode === '--receipts')) {
    const data = await readJson(file)
    if (mode === '--simulate') return simulateScenario(data)
    if (!Array.isArray(data) || !data.length || data.length > 200) throw new Error('Expected 1–200 receipts')
    return fromReceipts(data)
  }
  throw new Error('Use --recorded global|partitioned, --receipts receipts.json or --simulate scenario.json')
}

if (import.meta.main) {
  try {
    console.log(JSON.stringify(await capture(process.argv.slice(2))))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
