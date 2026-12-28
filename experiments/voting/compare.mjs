import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { xdr } from '@stellar/stellar-sdk/base'
import { analyze } from '../../dist/core/index.js'
import { decodeBatch } from '../../dist/stellar/decode.js'

const file = name => new URL('./target/' + name, import.meta.url)
const aliases = new Map()
function compare(layout, shards) {
  const ids = new Map()
  const voters = []
  const calls = readFileSync(file(layout + '.txt'), 'utf8').trim().split('\n').map(line => {
    const [id, ...hex] = line.trim().split(' ')
    assert.equal(hex.length, 2)
    const readWrite = hex.map(raw => {
      const key = xdr.LedgerKey.fromXDR(Buffer.from(raw, 'hex'))
      assert.equal(key.type, 'contractData')
      const full = key.toXDR('base64')
      const fields = key.contractData.key.vec
      const kind = fields[0].sym.toString()
      assert(['Count', 'Voter'].includes(kind))
      if (kind === 'Voter') voters.push(full)
      else {
        assert.equal(fields[1].u32, 7)
        assert(fields[2].u32 < shards)
      }
      const alias = kind === 'Voter' ? 'Voter-' + id.slice(4) : 'Count-7-' + fields[2].u32
      if (aliases.has(alias)) assert.equal(aliases.get(alias), full)
      aliases.set(alias, full)
      ids.set(full, alias)
      return full
    })
    return { id, readOnly: [], readWrite }
  })
  const report = analyze(calls)
  assert.equal(report.nodes, 100)
  assert.equal(new Set(voters).size, 100)
  assert.equal(report.contestedKeys, shards)
  assert.equal(report.isolated, 0)
  assert.equal(report.conflictingPairs, 100 * (100 / shards - 1) / 2)
  for (const h of report.hotspots) {
    assert.equal(h.writers, 100 / shards)
    assert(ids.get(h.key).startsWith('Count-'))
  }

  // Short aliases fit the synthetic importer. Preserve a reversible full XDR dictionary.
  const batch = { kind: 'synthetic', calls: calls.map(c => ({
    ...c, readWrite: c.readWrite.map(k => ids.get(k)),
  })) }
  const dictionary = Object.fromEntries([...ids].map(([key, alias]) => [alias, key]))
  const replay = decodeBatch(batch).calls.map(c => ({
    ...c, readWrite: c.readWrite.map(alias => dictionary[alias]),
  }))
  assert.deepEqual(analyze(replay), report)
  const lines = batch.calls.map(call => '  ' + JSON.stringify(call))
  writeFileSync(file(layout + '.json'), '{"kind":"synthetic","calls":[\n' + lines.join(',\n') + '\n]}\n')
  console.log('Local synthetic workload', layout, report.conflictingPairs, 'pairs', report.contestedKeys, 'contested keys')
  console.log('First shared key', report.edges[0])
  return voters
}
assert.deepEqual(compare('global', 1), compare('partitioned', 4))
writeFileSync(file('keys.json'), JSON.stringify(Object.fromEntries(aliases), null, 2) + '\n')
for (const name of ['global.json', 'partitioned.json', 'keys.json']) {
  const example = new URL('./examples/' + name, import.meta.url)
  assert.deepEqual(JSON.parse(readFileSync(file(name))), JSON.parse(readFileSync(example)), name)
}
