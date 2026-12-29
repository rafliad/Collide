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

The [galaxy view](galaxy/after-desktop.png) adapts MIT-licensed rendering, materials
and camera techniques from [Cosmograph](https://github.com/Interspace-Ventures/cosmograph)
by Interspace Venture. The pre-existing renderer is credited separately from
COLLIDE’s report mapping, Soroban profiler and experiments. See the
[source inventory](rebranding.md) and [license](../licenses/cosmograph-MIT.txt).

## Judge walkthrough

- **Repository** [rafliad/Collide](https://github.com/rafliad/Collide). Use the final merged revision with the Testnet evidence.
- **Run locally** with Node 24. Run `npm ci`, then `npm run demo`. No keys or environment settings required.
- **Replay** the [recorded ledger](http://127.0.0.1:4173/?example=6470855). Choose a graph link marked **3** and compare the [write permissions](p6/pair.png).
- **Test the hypothesis** by selecting **Balance** and **Exclude key**. Inspect [the three surviving pairs](galaxy/excluded.png), select one for its Reserve keys, then **Reset**.
- **Try a design change** with the [two synthetic voting batches](../experiments/voting/README.md). Moving from one counter to four kept the same 100 votes while changing the number of conflicting pairs from 4,950 to 1,200. This comparison uses local Wasm storage changes with mocked authorization. It supplies no on-chain activity or latency measurement.
- **Check live integration** with **Use latest → Load ledger** or `npm run smoke:live`. Compare the reported sequence and outer hashes with the returned Horizon source while retained. Results vary. The [two recorded hashes](../README.md#reproduce-a-conflict-from-the-command-line) are historical inputs from other participants. Use the separate project-owned voting records below for our on-chain evidence.
- **Verify project activity** in [two Testnet deployments and eight votes](testnet.md). Open **Voting** for links to each receipt. Four matched voters produced six potential pairs on the global layout and zero on the partitioned layout across separate ledgers. Run `node scripts/check-votes.mjs --live` after building.
- **Evidence** includes the [original silent walkthrough assembled from browser screenshots](p6/walkthrough.mp4), [automated timings](p6/timing.json), [local checks](../STATUS.md#p6-release), [updated mobile key list](review/after.png), [live replay](evidence.md) and [MCP transcript](mcp.md).

## Owner checklist before submission

Checked on December 29, 2026. The [event details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)
include developer tooling, require a public open-source repository with a
README, Stellar network references and setup instructions or a live link.
Video is optional. The official countdown controls the deadline, displayed
as **January 2, 2027 at 00:00 WIB** (January 1 at 17:00 UTC) after extension.

- Use the voting deployments as evidence and label the other ledger samples as third-party inputs. The [official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)
  prohibit borrowed evidence. Never present observed hashes as project activity.
- Each entrant should check section 3 at entry and payout, including age
  (18 and local majority), location, citizenship, residence, sanctions,
  cryptocurrency restrictions, organizer or judge connections and existing
  agreements. Individual eligibility has not been assessed.
- MIT covers original code. Check redistribution rights for the supplied materials. Confirm
  the public checkout contains the final fixes. Only event-period work
  counts, and judging uses the repository at the deadline.
- Register and submit the project on DoraHacks before the countdown expires.
  Registration, acceptance of terms and submission remain with the owner.
