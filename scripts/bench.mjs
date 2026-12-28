import { cpus, platform, arch } from 'node:os'
import { strictEqual } from 'node:assert'
import { analyze } from '../dist/core/index.js'

const calls = Array.from({ length: 100 }, (_, i) => ({
  id: String(i),
  readOnly: [],
  readWrite: ['counter', 'own' + i],
}))
const times = Array.from({ length: 10 }, () => {
  const start = performance.now()
  const result = analyze(calls)
  const ms = performance.now() - start
  strictEqual(result.conflictingPairs, 4950)
  return ms
}).sort((a, b) => a - b)
console.log(cpus()[0].model, platform(), arch(), process.version)
console.log('100 calls, 4950 pairs, 10 runs, median ms', ((times[4] + times[5]) / 2).toFixed(2))
