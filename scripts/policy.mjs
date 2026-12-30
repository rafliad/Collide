export function threshold(value) {
  if (typeof value !== 'string' || !/^\d{1,3}(\.\d{1,4})?$/.test(value) || Number(value) > 100)
    throw new Error('Expected 0–100 percentage points with up to four decimal places')
  return Number(value)
}

export function evaluate(data, max) {
  const pairs = data.baseline.possiblePairs
  const deltaPP = pairs ? data.deltaPairs * 100 / pairs : null
  if (max === null) return { deltaPP }
  if (!pairs) throw new Error('Checking a rate requires at least two matched calls')
  // Compare integers so equality at the configured decimal boundary always passes.
  const passed = data.deltaPairs * 1000000 <= Math.round(max * 10000) * pairs
  return { deltaPP, policy: { maxRegressionPP: max, passed } }
}
