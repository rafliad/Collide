import { useState } from 'react'
import { Check, CircleAlert, FlaskConical, Plus, RotateCcw, X } from 'lucide-react'
import { createScheduler } from '../core/schedule.js'
import { InputError } from '../core/index.js'
import './puzzle.css'

const calls = [
  { id: 'A', readOnly: [], readWrite: ['X'] },
  { id: 'B', readOnly: [], readWrite: ['Y'] },
  { id: 'C', readOnly: [], readWrite: ['X', 'Z'] },
  { id: 'D', readOnly: [], readWrite: ['Y', 'Z'] },
]
const game = createScheduler(calls, 2)
const percent = (value: number) => Math.round(value * 100) + '%'
const blank = (): (string | null)[] => Array(game.workers).fill(null)
const start = () => Array.from({ length: game.lowerBound }, blank)
type Board = ReturnType<typeof start>

function Comparison({
  title,
  plan,
  description,
}: {
  title: string
  plan: typeof game.fifo
  description: string
}) {
  return (
    <div className="strategy">
      <div className="between">
        <h3>{title}</h3>
        <strong>{plan.rounds} rounds</strong>
      </div>
      <div className="occupancy" aria-hidden="true">
        {plan.schedule.map((row, i) => (
          <span key={i}>
            {blank().map((_, j) => (
              <i className={row[j] ? 'filled' : ''} key={j} />
            ))}
          </span>
        ))}
      </div>
      <small>{percent(plan.utilization)} utilization</small>
      <p>{description}</p>
      <details>
        <summary>Show {title} rounds</summary>
        {plan.schedule.map((row, i) => (
          <div className="between" key={i}>
            Round {i + 1}
            <code>{row.join(' + ')}</code>
          </div>
        ))}
      </details>
    </div>
  )
}

export function Puzzle() {
  const [board, setBoard] = useState(start)
  const [selected, setSelected] = useState<string | null>('A')
  const [error, setError] = useState('')
  const [score, setScore] = useState<ReturnType<typeof game.score>>()
  const assigned = new Set(board.flat().filter((id) => id !== null))

  function update(next: Board, check = false) {
    const rounds = next.map((row) => row.filter((id) => id !== null))
    try {
      const pending = game.validate(rounds)
      if (check || pending.length === 0) {
        // Blank worker slots and unused rounds are outside the submitted plan.
        const used = rounds.filter((row) => row.length)
        setScore(game.score(used))
        setBoard(next.filter((row) => row.some(Boolean)))
      } else {
        setScore(undefined)
        setBoard(next)
      }
      setSelected(pending[0] ?? null)
      setError('')
    } catch (cause) {
      if (!(cause instanceof InputError)) throw cause
      setError(cause.message.replace(/^BAD_INPUT: /, ''))
    }
  }

  function slot(round: number, worker: number) {
    const previous = board[round]![worker]
    const next = board.map((row) => [...row])
    next[round]![worker] = previous ? null : selected
    update(next)
    if (previous) setSelected(previous)
  }

  return (
    <main className="wrap puzzle">
      <div className="heading">
        <h1>Scheduling puzzle</h1>
        <span>
          <FlaskConical />
          Synthetic
        </span>
      </div>
      <p>Fit four calls into two rounds. Calls in the same round cannot write to the same key.</p>
      <div className="play">
        <section>
          <div className="bar">
            <h2>Your schedule</h2>
            <button onClick={() => update(start())}>
              <RotateCcw />
              Start over
            </button>
          </div>
          <div className="board">
            <div className="tray">
              {calls.map(({ id, readWrite }) => (
                <button
                  key={id}
                  aria-label={'Select call ' + id}
                  disabled={assigned.has(id)}
                  aria-pressed={selected === id}
                  aria-describedby={'writes-' + id}
                  onClick={() => {
                    setSelected(id)
                    setError('')
                  }}
                >
                  <strong>{id}</strong>
                  <span id={'writes-' + id}>
                    Writes <code>{readWrite.join(', ')}</code>
                  </span>
                </button>
              ))}
            </div>
            <p className="hint">Choose a call, then an empty slot. Select a placed call to remove it.</p>
            <div className="round">
              <span />
              {blank().map((_, i) => (
                <strong key={i}>Worker {i + 1}</strong>
              ))}
            </div>
            {board.map((row, i) => (
              <div className="round" key={i}>
                <strong>Round {i + 1}</strong>
                {row.map((id, j) => (
                  <button
                    key={j}
                    className={id ? 'placed' : 'slot'}
                    aria-label={
                      (id ? 'Remove ' + id + ' from ' : 'Place in ') +
                      'round ' +
                      (i + 1) +
                      ' worker ' +
                      (j + 1)
                    }
                    disabled={!id && !selected}
                    onClick={() => slot(i, j)}
                  >
                    {id ? (
                      <>
                        <strong>{id}</strong>
                        <X />
                      </>
                    ) : (
                      <Plus />
                    )}
                  </button>
                ))}
              </div>
            ))}
            <div className="feedback" aria-live="polite">
              {error ? (
                <div className="invalid">
                  <CircleAlert />
                  {error}
                </div>
              ) : score ? (
                <div className="valid">
                  <Check />
                  <span>
                    <strong>{score.meetsBound ? 'Optimal for this puzzle' : 'Valid schedule'}</strong>
                    {' · '}
                    {score.rounds} rounds · {percent(score.utilization)} utilization
                  </span>
                </div>
              ) : (
                <span>
                  {assigned.size} of {calls.length} placed · Call {selected} selected
                </span>
              )}
            </div>
            <div className="between">
              <button
                disabled={board.length === calls.length || !!score}
                onClick={() => {
                  setBoard([...board, blank()])
                  setError('')
                }}
              >
                <Plus />
                Add round
              </button>
              {score ? (
                <button className="primary" onClick={() => update(start())}>
                  Try again
                </button>
              ) : (
                <button className="primary" onClick={() => update(board, true)}>
                  Check schedule
                </button>
              )}
            </div>
          </div>
        </section>
        <section>
          <div className="bar">
            <h2>Compare strategies</h2>
          </div>
          <Comparison
            title="Next-fit FIFO"
            plan={game.fifo}
            description="Take calls in input order. Once a round closes, leave its empty slots unused."
          />
          <Comparison
            title="Degree heuristic"
            plan={game.degree}
            description="Start with the most conflicts, breaking ties by call ID. Use the earliest compatible slot."
          />
          <div className="bound">
            <strong>Lower bound · {game.lowerBound} rounds</strong>
            <p>
              Four calls need at least two rounds on two workers. A valid two-round solution reaches that
              minimum.
            </p>
          </div>
        </section>
      </div>
      <footer>
        Equal-duration calls, identical workers and one call per slot. Utilization is the fraction of
        occupied slots. This exercise ignores Stellar stages, ordering and resource budgets. It changes
        no ledger data.
      </footer>
    </main>
  )
}
