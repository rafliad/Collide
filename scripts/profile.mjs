import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { StrKey } from '@stellar/stellar-sdk/base'
import { analyze } from '../dist/core/index.js'
import { recommendations } from '../dist/core/advice.js'
import { metrics } from '../dist/core/compare.js'
import { argument, scenario } from '../dist/stellar/capture-schema.js'
import { simulateScenario } from '../dist/stellar/capture.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import { readJson } from './capture.mjs'
import example from '../examples/global-scenario.json' with { type: 'json' }

const usage = `collide profile [C… | scenario.json] [--contract C...] [--out NEW_FOLDER] [--json]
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

const signatureOf = fn => fn.name + '(' +
  fn.inputs.map(i => i.name + ': ' + i.type).join(', ') + ') → ' +
  (fn.outputs.join(', ') || 'void') + (fn.supported ? '' : ' [needs argsXdr]')

export async function inspect(contract, json) {
  const { discover } = await import('../dist/stellar/discovery.js')
  const methods = await discover(contract)
  if (!methods.length) throw new Error('No public methods found.')
  return json ? JSON.stringify({ network: 'testnet', contract, methods }) : methods.map(signatureOf).join('\n')
}

async function automatic(contract, ask) {
  const { discover, generate } = await import('../dist/stellar/discovery.js')
  const methods = await discover(contract)
  for (const method of methods) console.error(signatureOf(method))
  if (!methods.some(m => m.supported)) throw new Error('No supported methods. Use a scenario with argsXdr.')
  const name = await ask('Choose a method by name', s => methods.some(m => m.name === s && m.supported))
  const fn = methods.find(m => m.name === name)
  const source = await ask('Public source G…', s => StrKey.isValidEd25519PublicKey(s))
  const count = Number(await ask('Calls, 2–200 (Enter for 4)',
    s => !s || (/^\d+$/.test(s) && Number(s) >= 2 && Number(s) <= 200)) || 4)
  const first = fn.inputs.find(i => i.type === 'Address') ?? fn.inputs[0]
  const vary = first ? await ask('Input to vary (Enter for ' + first.name + ')',
    s => !s || fn.inputs.some(i => i.name === s)) || first.name : undefined
  const constants = new Map()
  for (const input of fn.inputs) {
    if (input.name === vary) continue
    const value = await ask('Fixed ' + input.name + ' (' + input.type + ', Enter for sample)')
    if (value) constants.set(input.name, convert(input.type.toLowerCase(), value))
  }
  const plan = generate(contract, fn, source, count, vary, constants)
  console.error('Generated public test inputs. Synthetic addresses may not have balances or permissions.')
  if (!vary || fn.inputs.find(i => i.name === vary).type === 'Bool')
    console.error('Inputs may repeat. Check that this represents your use case.')
  for (const call of plan.calls.slice(0, 4))
    console.error(call.id, JSON.stringify(call.args.map(a => a.value)))
  if (count > 4) console.error('… last call', JSON.stringify(plan.calls.at(-1).args.map(a => a.value)))
  const simulate = await ask('Simulate ' + count + ' calls now? [y/N] (Enter saves scenario only)',
    s => /^(y|n|yes|no)?$/i.test(s))
  return { plan, saveOnly: !/^y/i.test(simulate) }
}

async function guided(target) {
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
    if (target) return await automatic(target, ask)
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
  const [file] = positionals
  const direct = file && StrKey.isValidContract(file)
  if (direct && values.contract) throw new Error(usage)
  const generated = direct ? await guided(file) : undefined
  const raw = generated ? generated.plan : file ? await readJson(file) : await guided()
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
  if (generated?.saveOnly) {
    const path = join(values.out, 'scenario.json')
    return json ? JSON.stringify({ simulated: false, path }) : 'Saved ' + path + ' without simulation.'
  }
  console.error('Simulating ' + input.calls.length + ' independent calls on public Stellar Testnet…')
  const capture = await simulateScenario(input)
  const batch = decodeBatch(capture)
  const report = analyze(batch.calls)
  const ledgers = [...new Set(capture.calls.map(c => c.ledger))]
  const hotspots = report.hotspots.slice(0, 10).map(h => ({
    ...h, label: batch.keys.get(h.key).label,
    pair: report.edges.find(edge => edge.keys.includes(h.key)).pair,
  }))
  const advice = recommendations(report).map(h => ({ ...h, label: batch.keys.get(h.key).label }))
  const result = { advice, origin: 'simulation', network: 'testnet', ledgers, ...metrics(report), hotspots }
  await save('capture.json', capture)
  await save('report.json', result)
  if (json) return JSON.stringify(result)
  const top = hotspots[0]
  return [
    'Testnet · ' + result.nodes + ' calls · ' + result.conflictingPairs + '/' + result.possiblePairs + ' potential conflicts',
    top ? 'Top key ' + JSON.stringify(top.label) + ' affects ' + top.affectedPairs + ' pairs including ' +
      top.pair.join(' / ') : 'No shared key with write access in these simulations.',
    ...(top ? [advice[0].suggestion,
      'Ignoring this key alone would leave ' + advice[0].remainingPairs + ' conflicting pairs. Reprofile to validate.'] : []),
    ledgers.length > 1 ? 'Multiple ledgers observed. State may differ between calls.' : 'Ledger ' + ledgers[0],
    'Saved scenario.json, capture.json and report.json in ' + JSON.stringify(values.out),
    'Import capture.json in the explorer to inspect permissions.',
  ].join('\n')
}
