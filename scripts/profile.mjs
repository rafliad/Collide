import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { StrKey } from '@stellar/stellar-sdk/base'
import { analyze } from '../dist/core/index.js'
import { metrics } from '../dist/core/compare.js'
import { argument, scenario } from '../dist/stellar/capture-schema.js'
import { simulateScenario } from '../dist/stellar/capture.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import { readJson } from './capture.mjs'
import example from '../examples/global-scenario.json' with { type: 'json' }

const usage = `collide profile [scenario.json] [--contract C...] [--out NEW_FOLDER] [--json]
Without a file, follow the prompts or press Enter for the voting example.
A file argument requests immediate unsigned simulation on public Stellar Testnet.
Use public inputs only. The default output directory is collide-profile.`

const types = ['address', 'u32', 'i32', 'bool', 'symbol', 'string']
function convert(type, value) {
  if (type === 'u32' || type === 'i32') {
    if (!/^-?\d+$/.test(value)) return undefined
    return Number(value)
  }
  if (type === 'bool') return value === 'true' ? true : value === 'false' ? false : undefined
  return value
}

async function guided() {
  const rl = createInterface({ input: process.stdin, output: process.stderr, crlfDelay: Infinity })
  const lines = rl[Symbol.asyncIterator]()
  async function ask(prompt, valid = () => true) {
    for (;;) {
      process.stderr.write(prompt + ' > ')
      const { value, done } = await lines.next()
      if (done) throw new Error('Input ended. Run profile again or pass a scenario file.')
      if (valid(value)) return value
      console.error('Invalid input. Try again.')
    }
  }
  try {
    console.error('Stellar Testnet · Public inputs only. Never enter a secret key.')
    const contract = await ask('Contract C… (Enter for four example votes)',
      s => !s || StrKey.isValidContract(s))
    if (!contract) return example
    const source = await ask('Public source G…', s => StrKey.isValidEd25519PublicKey(s))
    const method = await ask('Method name', s => /^[a-zA-Z0-9_]{1,32}$/.test(s))
    const signature = await ask('Argument types in order, e.g. address u32 (Enter for none)\n' +
      types.join(' '), s => !s || (s.split(/\s+/).length <= 32 && s.split(/\s+/).every(t => types.includes(t))))
    const count = Number(await ask('Number of independent calls, 2–200 (Enter for 2)',
      s => !s || (/^\d+$/.test(s) && Number(s) >= 2 && Number(s) <= 200)) || 2)
    const calls = []
    for (let i = 0; i < count; i++) {
      const id = 'call' + String(i).padStart(3, '0')
      const actor = i === 0 ? source : await ask(id + ' source (Enter to reuse first)',
        s => !s || StrKey.isValidEd25519PublicKey(s)) || source
      const args = []
      for (const type of signature ? signature.split(/\s+/) : []) {
        const value = await ask(id + ' argument ' + (args.length + 1) + ' (' + type + ')', raw => {
          if (type === 'address' && !StrKey.isValidContract(raw) && !StrKey.isValidEd25519PublicKey(raw)) return false
          return argument.safeParse({ type, value: convert(type, raw) }).success
        })
        args.push({ type, value: convert(type, value) })
      }
      calls.push({ id, source: actor, contract, method, args })
    }
    return { network: 'testnet', calls }
  } finally {
    rl.close()
  }
}

export async function profile(args, json) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    contract: { type: 'string' }, out: { type: 'string', default: 'collide-profile' },
    help: { type: 'boolean' },
  } })
  if (values.help) return usage
  if (positionals.length > 1 || (values.contract !== undefined &&
      (!positionals.length || !StrKey.isValidContract(values.contract)))) throw new Error(usage)
  const raw = positionals.length ? await readJson(positionals[0]) : await guided()
  const parsed = scenario.safeParse(raw)
  if (!parsed.success || parsed.data.calls.length < 2)
    throw new Error('Expected a Testnet scenario with 2–200 calls. Use scenario.json instead of capture.json.')
  const input = parsed.data
  if (values.contract) {
    if (new Set(input.calls.map(c => c.contract)).size !== 1)
      throw new Error('Only a single-contract scenario can be retargeted.')
    for (const call of input.calls) call.contract = values.contract
  }
  const encoded = JSON.stringify(input)
  if (Buffer.byteLength(encoded) > 5 * 1024 * 1024) throw new Error("Scenario exceeds 5 MiB")
  if (/\bS[A-Z2-7]{55}\b/.test(encoded)) throw new Error("Possible private key in input. Use public inputs only.")
  if (new Set(input.calls.map(c => c.id)).size !== input.calls.length) throw new Error("Duplicate call ID")
  const save = async (name, data) => writeFile(join(values.out, name), JSON.stringify(data) + '\n', { flag: 'wx' })
  try {
    await mkdir(values.out)
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Output exists. Choose a new folder with --out.')
    throw error
  }
  await save('scenario.json', input)
  console.error('Simulating ' + input.calls.length + ' independent calls on public Stellar Testnet…')
  const capture = await simulateScenario(input)
  const batch = decodeBatch(capture)
  const report = analyze(batch.calls)
  const ledgers = [...new Set(capture.calls.map(c => c.ledger))]
  const hotspots = report.hotspots.slice(0, 10).map(h => ({
    ...h, label: batch.keys.get(h.key).label,
    pair: report.edges.find(edge => edge.keys.includes(h.key)).pair,
  }))
  const result = { origin: 'simulation', network: 'testnet', ledgers, ...metrics(report), hotspots }
  await save('capture.json', capture)
  await save('report.json', result)
  if (json) return JSON.stringify(result)
  const top = hotspots[0]
  return [
    'Testnet · ' + result.nodes + ' calls · ' + result.conflictingPairs + '/' + result.possiblePairs + ' potential conflicts',
    top ? 'Top key ' + JSON.stringify(top.label) + ' affects ' + top.affectedPairs + ' pairs including ' +
      top.pair.join(' / ') : 'No shared key with write access in these simulations.',
    ledgers.length > 1 ? 'Multiple ledgers observed. State may differ between calls.' : 'Ledger ' + ledgers[0],
    'Saved scenario.json, capture.json and report.json in ' + JSON.stringify(values.out),
    'Import capture.json in the explorer to inspect permissions.',
  ].join('\n')
}
