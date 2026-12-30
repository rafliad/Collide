export function threshold(value) {
  if (typeof value !== 'string' || !/^\d{1,3}(\.\d{1,4})?$/.test(value) || Number(value) > 100)
    throw new Error('Expected 0–100 percentage points with up to four decimal places')
  return Number(value)
}

export function evaluate(data, max, caps = {}) {
  const pairs = data.baseline.possiblePairs
  const deltaPP = pairs ? data.deltaPairs * 100 / pairs : null
  if (max === null) return { deltaPP }
  if (!pairs) throw new Error('Checking a rate requires at least two matched calls')
  // Compare integers so equality at the configured decimal boundary always passes.
  const passed = data.deltaPairs * 1000000 <= Math.round(max * 10000) * pairs
  const actual = {
    addedPairs: data.added.count,
    extraReads: data.impact.maxReadOnlyIncrease,
    extraWrites: data.impact.maxWritableIncrease,
  }
  const checks = Object.entries(caps).map(([name, limit]) => ({
    name, limit, actual: actual[name], passed: actual[name] <= limit,
  }))
  return { deltaPP, policy: { maxRegressionPP: max, passed: passed && checks.every(c => c.passed),
    ...(checks.length && { ratePassed: passed, checks }) } }
}

const limits = new Map([
  ['--max-added-pairs', 'addedPairs'],
  ['--max-extra-reads', 'extraReads'],
  ['--max-extra-writes', 'extraWrites'],
])

export function budgets(args) {
  const result = {}
  for (let i = 0; i < args.length; i += 2) {
    const key = limits.get(args[i])
    const raw = args[i + 1]
    if (!key || Object.hasOwn(result, key) || !/^\d{1,5}$/.test(raw))
      throw new Error('Use each optional budget once with an integer from 0 to 99999.')
    result[key] = Number(raw)
  }
  return result
}
