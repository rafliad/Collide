import { ArrowRight } from 'lucide-react'
import global from '../../experiments/voting/examples/global.json' with { type: 'json' }
import partitioned from '../../experiments/voting/examples/partitioned.json' with { type: 'json' }
import { load } from './load.js'
import type { Model } from './model.js'
import proof from '../../experiments/voting/testnet.json' with { type: 'json' }
import { compareVotes } from '../stellar/voting.js'


function TestnetProof() {
  return (
    <section className="proof">
      <h2>Recorded Testnet votes</h2>
      <p>Four voters tried both contracts. We compare their declared accesses across
        separate ledgers. Each number below links to a vote on Horizon.</p>
      {Object.entries(proof).map(([name, run]) => {
        const { report } = compareVotes(run)
        return (
          <div key={name}>
            <strong>{name === 'global' ? 'One counter' : 'Four counters'} · {report.conflictingPairs} pairs</strong>
            <a href={'https://horizon-testnet.stellar.org/transactions/' + run.deploy}
              target="_blank" rel="noreferrer">Deployment</a>
            {run.votes.map(vote => (
              <a key={vote.hash} href={'https://horizon-testnet.stellar.org/transactions/' + vote.hash}
                target="_blank" rel="noreferrer">{vote.ledger}</a>
            ))}
          </div>
        )
      })}
    </section>
  )
}

const layouts = [load(global), load(partitioned)]

export function Voting({ apply, active }: { apply: (model: Model) => void, active: Model | null }) {
  const baseline = layouts[0]!.original.conflictingPairs
  const reduction = 100 * (1 - layouts[1]!.original.conflictingPairs / baseline)
  return (
    <>
      <div className="comparison">
        <div>
          <h2>{reduction.toFixed(2)}% fewer conflicting pairs</h2>
          <p>Same {layouts[0]!.original.nodes} votes. Splitting the tally across four counters
            reduces shared writes, but reading the total now takes four lookups.</p>
        </div>
        {layouts.map((model, i) => {
          const { contestedKeys, conflictingPairs } = model.original
          const name = i ? 'Four counters' : 'One counter'
          return (
            <button key={name} aria-pressed={active === model} onClick={() => apply(model)}>
              <span>{name} <ArrowRight /></span>
              <strong>{conflictingPairs.toLocaleString('en-US')} pairs</strong>
              <span className="track"><span style={{width: 100 * conflictingPairs / baseline + '%'}} /></span>
              <small>{contestedKeys} contested {contestedKeys === 1 ? 'key' : 'keys'} · Inspect below</small>
            </button>
          )
        })}
        <small>These synthetic batches use changed storage entries from local runs with mocked
          authorization. They measure overlap, not latency. Choose a layout to replace the current report.</small>
      </div>
      <TestnetProof />
    </>
  )
}
