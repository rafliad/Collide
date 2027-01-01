import { z } from 'zod'
import { source, tool } from '../mcp/schema.js'
import { execute } from '../mcp/tools.js'
import { discover, generate } from '../stellar/discovery.js'
import { scenario } from '../stellar/capture-schema.js'
import { simulateScenario } from '../stellar/capture.js'

const contract = z.strictObject({ contract: z.string().regex(/^C[A-Z2-7]{55}$/) })
const plan = contract.extend({
  source: z.string().regex(/^G[A-Z2-7]{55}$/),
  method: z.string().min(1).max(32),
  count: z.int().min(2).max(10).optional(),
  vary: z.string().min(1).max(32).optional(),
  constants: z.record(z.string().max(32), z.union([z.int(), z.boolean(), z.string().max(256)])).optional(),
})
const simulation = z.strictObject({ scenario: scenario.extend({ calls: scenario.shape.calls.max(10) }) })
const advice = z.strictObject({ source })
const guide = z.strictObject({ topic: z.enum(['start', 'profile', 'checks', 'mcp', 'privacy']) })
const topics = {
  start: 'Use compare_batches with voting layouts global and partitioned. Inspect vote000 and vote001 in each. Counts describe potential conflicts only.',
  profile: 'Discover the contract, choose a method, vary one named input and set constants for others. Review generate_workload output before simulate_workload. Only send public Testnet data.',
  checks: 'Match IDs and inputs. Check added pairs and impact.calls even when the rate stays flat. Replay on equivalent state.',
  mcp: 'Use source.kind example for a saved ledger. Use find_hotspots then inspect_pair with two call IDs. Follow nextOffset until null.',
  privacy: 'Public endpoint. Never send secrets or private workloads. Use the local stdio package for sensitive data. Simulations contact Stellar Testnet.',
}

export const extra = [
  tool('discover_contract', 'List methods and input types from a deployed Stellar Testnet contract.', contract),
  tool('generate_workload', 'Discover a Testnet method and generate 2–10 editable calls. Vary one named input. No simulation.', plan),
  tool('simulate_workload', 'Simulate up to ten public Testnet calls independently without signing. Returns a capture.', simulation),
  tool('profile_contract', 'Discover, generate and simulate public Testnet calls. Returns a contention report. Use only with public inputs.', plan),
  tool('get_recommendations', 'Suggest storage changes based on measured hotspot overlap. Verify invariants before applying.', advice),
  tool('get_documentation', 'Read a COLLIDE workflow or privacy note.', guide),
]

function result(data: Record<string, unknown>) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }], structuredContent: data }
}

export const runRemote: typeof execute = async (name, input, signal) => {
  try {
    const deadline = AbortSignal.any([AbortSignal.timeout(23000), ...(signal ? [signal] : [])])
    if (name === 'get_documentation') {
      const { topic } = guide.parse(input)
      return result({ topic, instructions: topics[topic], url: 'https://collide.rafliad.site/docs#' + (topic === 'privacy' ? 'mcp' : topic) })
    }
    if (name === 'discover_contract') return result({ methods: await discover(contract.parse(input).contract) })
    if (name === 'simulate_workload') {
      return result({ capture: await simulateScenario(simulation.parse(input).scenario, deadline) })
    }
    if (name === 'generate_workload' || name === 'profile_contract') {
      const p = plan.parse(input)
      const fn = (await discover(p.contract)).find(f => f.name === p.method)
      if (!fn?.supported) throw new Error()
      const vary = p.vary ?? fn.inputs.find(i => !Object.hasOwn(p.constants ?? {}, i.name))?.name
      const workload = generate(p.contract, fn, p.source, p.count ?? 4, vary, new Map(Object.entries(p.constants ?? {})))
      if (name === 'generate_workload') return result({ scenario: workload })
      const capture = await simulateScenario(workload, deadline)
      const report = await execute('analyze_batch', { source: capture }, deadline)
      if (report.isError) return report
      return { ...report, structuredContent: { ...report.structuredContent, scenario: workload, ledgers: capture.calls.map(c => c.ledger) } }
    }
    if (name === 'get_recommendations') {
      const report = await execute('analyze_batch', advice.parse(input), deadline)
      if (report.isError) return report
      const { hotspots, advice: recommendations, conflictingPairs } = report.structuredContent!
      return result({ conflictingPairs, hotspots, recommendations })
    }
    return await execute(name, input, deadline)
  } catch {
    return { isError: true, content: [{ type: 'text', text: 'Check tool inputs, supported method, public source and Testnet availability. Try a smaller workload.' }] }
  }
}
