import { writeFile } from 'node:fs/promises'
import { fetchLedger, latest } from '../dist/stellar/horizon.js'

const arg = process.argv.slice(2).find((value) => value !== '--save')
const { batch, decoded, report } = await fetchLedger(arg ?? String((await latest()).sequence))
const { ledger, source, closedAt } = batch
const { received, failed, other, calls } = decoded
const { nodes, conflictingPairs, isolated, contestedKeys, edges } = report
console.log(
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      ledger,
      source,
      closedAt,
      received,
      failed,
      other,
      nodes,
      conflictingPairs,
      isolated,
      contestedKeys,
      examples: edges[0]?.pair ?? calls.slice(0, 2).map((c) => c.id),
      key: edges[0]?.keys[0] ?? calls[0]?.readWrite[0],
    },
    null,
    2,
  ),
)
if (process.argv.includes('--save')) {
  await writeFile(
    new URL('../fixtures/testnet-' + ledger + '.json', import.meta.url),
    JSON.stringify(batch, null, 2) + '\n',
    { flag: 'wx' },
  )
}
