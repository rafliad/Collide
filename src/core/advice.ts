import type { Report } from './index.js'

export function recommendations(report: Report) {
  return report.hotspots.slice(0, 3).map(h => {
    const suggestion = h.writers > 1
      ? 'If these updates are independent, split the shared entry by actor or partition. Check aggregate read costs and preserve atomic invariants.'
      : 'Separate frequently updated fields from data that readers need. Check consistency and the cost of additional entries.'
    return {
      ...h, remainingPairs: report.conflictingPairs - h.exclusivePairs,
      suggestion: suggestion + (h.exclusivePairs < h.affectedPairs
        ? ' Other keys also constrain some of these pairs. Inspect their shared permissions.' : ''),
    }
  })
}
