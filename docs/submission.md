# COLLIDE · Full Orbit submission draft

## Project description

Which ledger entry makes seemingly independent Soroban calls overlap?
COLLIDE lets contract developers trace each potential conflict back to the
exact serialized keys and access permissions in two transaction footprints.

In recorded Stellar Testnet ledger 6470855, four calls request write access
to one Balance entry. That creates six pairs. Ignore the entry and three
pairs remain. Each still shares two distinct Reserve entries. This lets a
developer check whether changing one storage key could even remove an
overlap before redesigning a contract.

The local web inspector and two read-only MCP tools use the same TypeScript
engine. Developers can inspect a fresh Testnet ledger, replay the recorded
example offline or test a synthetic batch. A separate synthetic puzzle
illustrates how scheduling order affects equal-duration rounds. The profiler
measures declared overlap and makes no prediction about execution time.

## Judge walkthrough

- **Repository** [rafliad/Collide](https://github.com/rafliad/Collide). The [reviewed revision](https://github.com/rafliad/Collide/commit/a0606f8689b09e85549617ae9bcb2ca2eeda5396) was public on December 28. Verify the final revision before submission.
- **Run locally** with Node 24. Run `npm ci`, then `npm run demo`. No keys or environment settings required.
- **Replay** the [recorded ledger](http://127.0.0.1:4173/?example=6470855). Choose a graph link marked **3** and compare the [write permissions](p6/pair.png).
- **Test the hypothesis** by selecting **Balance** and **Exclude key**. Inspect [the three surviving pairs](p6/excluded.png), select one for its Reserve keys, then **Reset**.
- **Check live integration** with **Use latest → Load ledger** or `npm run smoke:live`. Compare the reported sequence and outer hashes with the returned Horizon source while retained. Results vary. The [two recorded hashes](../README.md#reproduce-a-conflict-from-the-command-line) are historical inputs from other participants. COLLIDE has no deployed contract and originated no transactions.
- **Evidence** includes the [silent walkthrough assembled from browser screenshots](p6/walkthrough.mp4), [automated timings](p6/timing.json), [local checks](../STATUS.md#p6-release), [live replay](evidence.md) and [MCP transcript](mcp.md).

## Owner checklist before submission

Checked on December 28, 2026. The [event details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)
include developer tooling, require a public open-source repository with a
README, Stellar network references and setup instructions or a live link.
Video is optional. The official countdown controls the deadline, displayed
as **December 30 at 03:00 WIB** (December 29 at 20:00 UTC).

- Confirm with the organizers whether a reproducible read-only Horizon query
  qualifies as Stellar evidence. The [official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)
  prohibit borrowed evidence. Never present observed hashes as project activity.
- Each entrant should check section 3 at entry and payout, including age
  (18 and local majority), location, citizenship, residence, sanctions,
  cryptocurrency restrictions, organizer or judge connections and existing
  agreements. Individual eligibility has not been assessed.
- Resolve licensing and rights to redistribute the supplied materials. Confirm
  the public checkout contains the final fixes. Only event-period work
  counts, and judging uses the repository at the deadline.
- Register and submit the project on DoraHacks before the countdown expires.
  Registration, acceptance of terms and submission remain with the owner.
