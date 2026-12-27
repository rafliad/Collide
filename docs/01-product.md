# 01   Product requirements

## The problem

A voting developer gives each voter a separate record and increments one global counter. All functional tests pass. Every call still asks to write the same counter. A contract author wants a concrete key and the calls touching it before changing storage. Some shared writes, especially balances, are essential. Treat them as findings that need investigation.

**Primary user** — A Soroban developer reviewing a batch of calls or comparing storage changes.

**Secondary users** — A coding agent explaining an observed conflict, a reviewer verifying evidence and a judge exploring a scheduling puzzle.

**Promise** — Given a ledger or a saved workload, produce a reproducible map of potential data conflicts in its declared footprints. A footprint records permitted ledger access. Write permission alone does not establish a value change. A graph cannot prove slow execution, causation or application correctness.

## User stories and acceptance

| ID | Story | Observable result | Phase |
|---|---|---|---|
| R1 | I want evidence without connecting a wallet. | Open the bundled Testnet example offline. See sequence, provenance, inclusion counts and bounded scope. | P1–2 |
| R2 | I need to understand one conflict. | Select an edge or table row. Both hashes, modes and every contributing full key are inspectable and copyable. | P2 |
| R3 | I want to locate shared state. | Rank keys by unique affected pairs. Selecting one highlights its calls. A reversible exclusion recomputes remaining edges. | P2 |
| R4 | I want to test my own workload. | Paste the supported JSON or enter a recent Testnet ledger sequence. Malformed data yields an actionable error. | P2–3 |
| R5 | I want the finding inside my editor. | Local MCP returns the same summary, drill-down and a reproducible web route for example or ledger. | P4 |
| R6 | I want to experiment with scheduling. | Solve the four-call puzzle and compare a valid arrangement to a greedy baseline. | Optional P5 |
| R7 | I need to verify this submission. | Fresh clone runs with documented commands, tests, actual public identifiers and honest limitations. | P6 |

## The screen

One page at first. Use a source bar, metric strip, conflict view, inspector and ranked keys. Keep the table usable if graph layout fails.

1. **Source bar.** Default to “Recorded Testnet · 6470855”. Offer Recent ledger and Import JSON. Keep network, sequence, data origin, source count, failed/skipped counts and selection visible. Show why a transaction is missing. One-click reset to example.
2. **Summary.** Eligible calls, conflicting pairs, isolated calls and contested keys. Each has a one-sentence definition. Display “Potential footprint conflicts” near the headline. Zero is a valid result.
3. **Graph.** One stable node per eligible call, one undirected edge per conflicting pair. Show the 4 connected calls and collapse the 30 isolates in the example with an expand control. Fixed deterministic ordering. Use keyboard-accessible rows with the same actions as clicks. For over 1,000 edges use a paginated table and selected neighborhood, keeping totals complete.
4. **Inspector.** Expand short hash to full identity. Pair view shows key label, canonical bytes in Base64, ledger type and permissions at both ends. A key view shows readers, writers, pair count and exclusive causes. Never assume a decoded Balance key is a defect.
5. **What-if.** Toggle one key off in the model. Display before, after, difference and “Hypothetical only. This does not change the ledger.” Reset restores the original. Keep the unmodified evidence available. Explain surviving conflicts by their remaining keys.
6. **Responsive behavior.** At 390px use stacked cards, a table alternative and wrapping or scroll for long values. Keyboard focus remains visible. Distinguish R/W with text and shape as well as color. Prefer instant interactions and accessible motion.

### Empty, loading and failure states

Keep the previous result labelled with its original source during a refresh. Ignore stale replies. Distinguish no eligible calls, no overlapping writes, malformed input, unsupported envelope, unavailable history, rate limit and offline. Never switch to sample data without explicit choice. For a partial record set disclose omissions and disable definitive comparison. Default live implementation rejects incomplete pages.

## Product boundaries

Ship one Testnet ledger at a time, imported workloads and an offline demo. Exclude arbitrary contract-address history, code-level attribution, local WASM execution, source scanning, mainnet, hosted MCP, user accounts, trend storage, automatic refactors and CI performance gates for user contracts. No hidden telemetry. Local tests and CI for COLLIDE itself are required.

Possible later experiments include collecting simulated footprints from initialized calls, comparing matched workloads and producing PR annotations. Contract bytes alone cannot specify the invocation arguments, ledger state or branches exercised. A future compare tool must hold those factors constant or disclose differences.
