import { analyze, InputError, type Call } from './index.js'

type Rounds = readonly (readonly string[])[]

export function createScheduler(calls: readonly Call[], workers: number) {
  if (!Number.isInteger(workers) || workers < 1 || workers > 8)
    throw new InputError('BAD_INPUT', 'Choose 1–8 workers.')
  if (calls.length > 32) throw new InputError('LIMIT', 'Schedule at most 32 calls.')

  const { edges } = analyze(calls)
  const ids = calls.map((c) => c.id)
  const conflicts = new Map(ids.map((id) => [id, new Map<string, string[]>()]))
  for (const {
    pair: [a, b],
    keys,
  } of edges) {
    conflicts.get(a)!.set(b, keys)
    conflicts.get(b)!.set(a, keys)
  }
  const lowerBound = Math.ceil(ids.length / workers)

  function validate(rounds: Rounds) {
    const seen = new Set<string>()
    for (const round of rounds) {
      if (round.length > workers)
        throw new InputError('BAD_INPUT', 'Too many calls for the available workers.')
      for (const [i, id] of round.entries()) {
        const neighbors = conflicts.get(id)
        if (!neighbors) throw new InputError('BAD_INPUT', 'Unknown call ' + id + '.')
        if (seen.has(id)) throw new InputError('BAD_INPUT', 'Call ' + id + ' is already assigned.')
        seen.add(id)
        for (const other of round.slice(0, i)) {
          const keys = neighbors.get(other)
          if (keys)
            throw new InputError(
              'BAD_INPUT',
              other +
                ' and ' +
                id +
                ' conflict on ' +
                (keys.length === 1 ? 'key ' : 'keys ') +
                keys.join(', ') +
                '. Choose another round.',
            )
        }
      }
    }
    return ids.filter((id) => !seen.has(id))
  }

  function score(rounds: Rounds) {
    const missing = validate(rounds)
    if (missing.length) throw new InputError('BAD_INPUT', 'Still needed: ' + missing.join(', ') + '.')
    if (rounds.some((row) => row.length === 0))
      throw new InputError('BAD_INPUT', 'Fill or remove empty rounds.')
    return {
      rounds: rounds.length,
      utilization: rounds.length ? ids.length / (rounds.length * workers) : 0,
      meetsBound: rounds.length === lowerBound,
    }
  }

  function schedule(strategy: 'fifo' | 'degree') {
    const order = [...ids]
    if (strategy === 'degree') {
      order.sort(
        (a, b) => conflicts.get(b)!.size - conflicts.get(a)!.size || (a < b ? -1 : a > b ? 1 : 0),
      )
    }
    const rounds: string[][] = []
    for (const id of order) {
      const neighbors = conflicts.get(id)!
      const candidates = strategy === 'fifo' ? rounds.slice(-1) : rounds
      const row = candidates.find((r) => r.length < workers && r.every((other) => !neighbors.has(other)))
      if (row) row.push(id)
      else rounds.push([id])
    }
    return { schedule: rounds, ...score(rounds) }
  }

  return { workers, lowerBound, validate, score, fifo: schedule('fifo'), degree: schedule('degree') }
}
