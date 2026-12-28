import { expect, test } from 'vitest'
import { createScheduler } from '../src/core/schedule.js'

const calls = (...writes: string[]) =>
  writes.map((keys, i) => ({
    id: String.fromCharCode(65 + i),
    readOnly: [],
    readWrite: [...keys],
  }))
const puzzle = calls('X', 'Y', 'XZ', 'YZ')
const scheduler = createScheduler(puzzle, 2)

test('next-fit FIFO never backfills, degree ties use ID and the player can reach the bound', () => {
  expect(scheduler.lowerBound).toBe(2)
  expect(scheduler.fifo).toEqual({
    schedule: [['A', 'B'], ['C'], ['D']],
    rounds: 3,
    utilization: 4 / 6,
    meetsBound: false,
  })
  expect(scheduler.degree).toEqual({
    schedule: [
      ['C', 'B'],
      ['D', 'A'],
    ],
    rounds: 2,
    utilization: 1,
    meetsBound: true,
  })
  expect(
    scheduler.score([
      ['A', 'D'],
      ['B', 'C'],
    ]),
  ).toEqual({ rounds: 2, utilization: 1, meetsBound: true })
  expect(scheduler.validate([['D'], []])).toEqual(['A', 'B', 'C'])
})

test('conflicts identify the actual shared key, including mixed modes', () => {
  expect(() => scheduler.validate([['C', 'D']])).toThrow('C and D conflict on key Z')
  expect(() =>
    scheduler.score([
      ['A', 'C'],
      ['B', 'D'],
    ]),
  ).toThrow('key X')
  const reader = { id: 'R', readOnly: ['Y'], readWrite: [] }
  const mixed = createScheduler([...puzzle, reader], 2)
  expect(() => mixed.validate([['R', 'D']])).toThrow('key Y')
  expect(mixed.fifo.schedule).toEqual([['A', 'B'], ['C'], ['D'], ['R']])
})

test('no score for incomplete, repeated, unknown, empty or over-capacity rounds', () => {
  expect(() => scheduler.score([['A', 'B'], ['C']])).toThrow('Still needed: D')
  expect(() =>
    scheduler.score([
      ['A', 'B'],
      ['A', 'D'],
    ]),
  ).toThrow('already assigned')
  expect(() => scheduler.score([['A', 'Q']])).toThrow('Unknown call')
  expect(() => scheduler.score([['A', 'B', 'C'], ['D']])).toThrow('Too many')
  expect(() => scheduler.score([['A', 'D'], [], ['B', 'C']])).toThrow('empty rounds')
})

test('capacity is a lower bound and conflict constraints can require more rounds', () => {
  const clique = createScheduler(calls('X', 'X', 'X'), 3)
  expect(clique.lowerBound).toBe(1)
  expect(clique.degree).toMatchObject({ rounds: 3, meetsBound: false })
  expect(createScheduler([], 1).fifo.utilization).toBe(0)
  expect(createScheduler(puzzle, 1).degree.rounds).toBe(4)
  expect(createScheduler(calls(...Array(32).fill('')), 8).fifo.rounds).toBe(4)
  expect(() => createScheduler(calls(...Array(33).fill('')), 8)).toThrow('LIMIT')
  for (const workers of [0, 9, 1.5]) expect(() => createScheduler(puzzle, workers)).toThrow('BAD_INPUT')
})

test('FIFO does not reopen old rounds and the heuristic can lose to input order', () => {
  expect(createScheduler(calls('X', 'X', 'Y'), 2).fifo.schedule).toEqual([['A'], ['B', 'C']])
  // Six-cycle with equal degrees. ID order pairs opposite vertices before adjacent ones.
  const [a, b, c, d, e, f] = calls('12', '34', '35', '16', '46', '25')
  const result = createScheduler([a!, c!, e!, b!, d!, f!], 3)
  expect(result.fifo.schedule).toEqual([
    ['A', 'C', 'E'],
    ['B', 'D', 'F'],
  ])
  expect(result.degree.schedule).toEqual([
    ['A', 'B'],
    ['C', 'D'],
    ['E', 'F'],
  ])
  expect(result.degree.meetsBound).toBe(false)
})
