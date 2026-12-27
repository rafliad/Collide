> Reading copy • 27 December 2026. Use the companion ZIP for repository files, fixtures and executable checks. All relative paths refer to the unpacked repository.

**COLLIDE-START.md**

# COLLIDE • Owner and agent handoff

**Decision.** Build a browser profiler and a local MCP adapter around one library. Show developers which transactions touch the same ledger entry, why each pair conflicts and which overlaps would remain after a hypothetical change. Make that explanation reproducible from actual Stellar Testnet data.

**Starting point.** This is a specification and reference data pack. It contains verified inputs, an independent check and acceptance criteria. The app, CI and MCP server are work for the implementation agent.

## Start from a new repo

1. Create an empty GitHub repository, e.g. collide, and clone it. Unzip the contents of this archive at its root. Check that AGENTS.md, docs/, fixtures/, checks/ and .github/ are present. In an existing repository merge any instruction or template files carefully.
2. Open the repo in your coding agent. Paste the prompt below. Use WSL or a regular Node 24 environment. A Stellar account is unnecessary.
3. Start reviewing at P1. The call traces and exact edge reasons are a stronger proof than a graph screenshot. Keep P5 optional. Reserve time for P6 even if the scheduler gets cut.
4. For a later review share the GitHub URL, PR number or branch and commit SHA, plus any private-repo access needed. The review should independently check the gate, not trust a checked box.

## Copy this into the coding agent

> Implement COLLIDE in this repository following AGENTS.md and docs/04-phases.md. Work sequentially through P0–P4 and P6. Add P5 before P6 only when the core is green and there is sufficient time. Start by checking the fixture oracle. Keep production logic independent. Create a reviewable change per phase with evidence in STATUS.md. At each gate run all required checks and fix failures before advancing dependent work. If blocked, document the exact blocker and continue independent work. Return a short summary per phase with test results, commands to reproduce, affected files and remaining risks. Do not publish or submit anything.

## What counts as a win

Load Testnet ledger 6470855 offline. Show 34 eligible calls, 6 unique conflicting pairs and 3 contested keys. Select the most contested key. Ignoring just this key in the model leaves 3 pairs. Explain the other causes. Run the same analysis via MCP. Finally load a different recent ledger live. No precomputed numbers in the UI.

## Reading order

| File | Question answered |
|---|---|
| Product (docs/01-product.md) | Who uses it and what do they see? |
| Engine and ERD (docs/02-engine.md) | What is a conflict and how is it computed? |
| Interfaces (docs/03-interfaces.md) | How do Testnet, browser and MCP connect? |
| Phase gates (docs/04-phases.md) | What should be built first and what proves completion? |
| Verification (docs/05-verification.md) | How will reviewers and judges reproduce it? |
| Progress (STATUS.md) | What actually passed? |

The 50-hour conversation estimate was wall time. Budget about 24 focus hours for required work plus sleep, review, submission and contingency. Revise at P1. The agent should check the current DoraHacks deadline directly. Target an internal freeze by Dec 29, 2026, 20:00 WIB if that leaves sufficient margin. All times here are planning estimates.


---

**AGENTS.md**

# COLLIDE implementation instructions

Build a read-only Soroban transaction contention profiler for Stellar Hacks Full Orbit. The first user is a developer investigating why independent-looking contract calls touch the same ledger entries. The judge should reproduce one real finding in under a minute. The code in checks/ is a reference oracle only. The application remains to be implemented.

## First task

Read COLLIDE-START.md, docs/01-product.md, docs/02-engine.md, docs/03-interfaces.md, docs/04-phases.md and docs/05-verification.md. Inspect the repository and respect its current setup. Start at the first unfinished phase. For a fresh checkout do P0 first, then P1 if assigned a full build. Do not spend the first session redesigning the product.

- Keep each phase independently reviewable in a separate commit or PR. Use the phase ID in the title. Update STATUS.md with evidence after running the tests. Do not mark a phase passed if a required check failed or was skipped. Separate implementation status from reviewer approval. If tasked with the entire build, continue after each passing gate without waiting for review unless the owner requests a pause.
- Implement only the requested scope. Prefer the smallest complete path P0–P4, then P6. P5 is optional. A deadline never justifies hardcoding a report. Keep all generated results traceable to input. Avoid edits to unrelated files. Never overwrite local user changes or push, publish, fund, sign or submit transactions without authorization.
- TypeScript strict, Node 24, npm with lockfile. Use one reusable pure engine. Keep I/O, SDK decoding, MCP and React outside it. Validate inputs at the boundary. Keep synthetic and observed data visibly separate. No database, AI model, wallet, key collection, smart contract deployment or third-party indexer needed for the core.
- If a platform detail disagrees with these notes, check the pinned SDK and official docs, add a minimal reproduction test, and document the decision. Preserve metric definitions unless explicitly revised. No silent scope changes.
- Never import the oracle or expected results into production. Fixtures must work after network access is removed. Run npm run verify before claiming readiness. State exactly what you ran, what failed and what remains. Include a quick reviewer walkthrough, measured results and next phase.


---

**docs/01-product.md**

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


---

**docs/02-engine.md**

# 02   Architecture, ERD and algorithm

## Deployment and boundaries

Use a single npm project for speed. Put pure types and algorithms in src/core, XDR and network adapters in src/stellar, browser components in src/web and the local executable in src/mcp. Compile shared TypeScript for Node and bundle it for Vite. No ambient network, time or randomness in core.

```mermaid
flowchart TD
    A[Recorded fixture] --> D[Decode and filter]
    B[Testnet ledger] --> D
    C[Imported batch] --> D
    D --> E[Normalized calls]
    E --> F[Conflict analysis]
    F --> G[Browser inspector]
    F --> H[Local MCP]
    F --> I[Optional puzzle]
```

Keep fetched data in memory. A local Node HTTP route can proxy Testnet as described in 03. Use the same adapter in MCP. The browser demo must work from the bundled fixture without outbound connectivity. Keep the independent oracle in checks/ out of runtime code.

## Logical ERD

This is an in-memory model. Collections are scoped to one report. No relational DB or migrations. Composite keys below prevent repeated accesses and double-counted edges.

```mermaid
erDiagram
    BATCH ||--o{ CALL : includes
    BATCH ||--o{ LEDGER_KEY : indexes
    CALL ||--o{ ACCESS : declares
    LEDGER_KEY ||--o{ ACCESS : referenced_by
    CALL ||--o{ EDGE : left_endpoint
    CALL ||--o{ EDGE : right_endpoint
    EDGE ||--|{ REASON : explained_by
    LEDGER_KEY ||--o{ REASON : causes
    BATCH ||--o{ SCHEDULE : compares
    SCHEDULE ||--o{ SLOT : contains
    CALL ||--o{ SLOT : assigned_to
    BATCH {
      string id PK
      string origin
      int ledger
      int received
      int excluded
    }
    CALL {
      string id PK
      string batch_id FK
      int ordinal
    }
    LEDGER_KEY {
      string id PK
      string batch_id FK
      string label
      string kind
    }
    ACCESS {
      string call_id FK
      string key_id FK
      string mode
    }
    EDGE {
      string id PK
      string left_id FK
      string right_id FK
    }
    REASON {
      string edge_id FK
      string key_id FK
    }
    SCHEDULE {
      string id PK
      string batch_id FK
      int workers
      string strategy
    }
    SLOT {
      string schedule_id FK
      string call_id FK
      int round
      int worker
    }
```

- A report namespaces its call and key IDs. A real call uses the outer transaction hash. A synthetic call uses its stable test ID. Preserve input ordinal for FIFO.
- Unique ACCESS is (call, key). W means read-write permission and subsumes R. EDGE is an ordered tuple of two different IDs sorted in ascending ASCII order. Encode with JSON.stringify([left,right]) if a string map key is needed.
- Unique REASON is (edge, key). Reconstruct each endpoint mode from ACCESS. An edge with two causes contributes once to total pairs and once to each key's affected count.
- SLOT is unique on (schedule, call) and (schedule, round, worker). Require all calls before scoring. No slots in a core-only build.

## Public core contract

```ts
type Call = { id: string, readOnly: string[], readWrite: string[] }
type Edge = { pair: [string,string], keys: string[] }
type KeyStat = { key: string, readers: number, writers: number,
  affectedPairs: number, exclusivePairs: number }
type Report = {
  nodes: number, conflictingPairs: number, isolated: number,
  contestedKeys: number, edges: Edge[], hotspots: KeyStat[]
}
declare function analyze(calls: readonly Call[]): Report
declare function excludeKey(calls: readonly Call[], key: string): Report
```

Store labels outside the core. Sort edges lexicographically by left then right, causes by key and contested hotspots by decreasing affectedPairs then ascending full key. Use ASCII code-unit comparisons, not locale collation. Include only contested keys in hotspots. No clock or random ID in the result. See fixtures/expected.json for the exact subset to compare after projecting out hotspots.

## Detection procedure

1. Validate unique IDs and caps. Within a call deduplicate keys. Remove any R also present in W. Do not mutate inputs.
2. Invert access into full key → sets of readers and writers. Shared reads create no edge.
3. For each key, enumerate unordered pairs of distinct writers and the Cartesian product of writers with readers. For every pair add the full key to that canonical pair's reason set. Never add self-pairs.
4. Compute the isolated count from nodes with zero incident edges. Compute exclusivePairs by counting edges whose reason set has size one. Compare it against the actual edge reduction after exclusion.
5. For a what-if, remove one named key from both access lists in a copy and run the same analyzer. Never discard an entire pair if another key explains it. Unknown IDs produce an error.

Let n be the number of calls, A the total unique accesses and w and r the per-key writer and reader counts. A key contributes w(w−1)/2 + wr pair reasons. With hash maps, construction takes expected O(A + total reasons) plus sorting. Memory grows with reasons, even when all keys explain the same pair. Pre-sum the formula before allocating edges. Limit to 200 calls, 256 keys per call, 10,000 total raw accesses and 100,000 reasons. Fail clearly when exceeded. Never silently sample.

**Metric checks.** For n=0 all counts are 0. For one call, isolated=1. Total pairs cannot exceed n(n−1)/2. Density, if shown, divides by this bound and reads N/A when n<2. A large isolated count does not equal a maximum independent set. A full graph of n writers has n(n−1)/2 edges.

## Scheduling exercise (optional)

Abstract equal-duration rounds with 1–8 identical workers and at most 32 calls. Any two incident nodes cannot occupy one round. Preserve all nodes exactly once. Use next-fit FIFO as a baseline. Walk input order, opening a new round when full or incompatible, without returning to a previous round. For a better heuristic, process descending degree, tie-break by ID and place each call in the earliest legal round with capacity. Display both scores even if the heuristic loses.

For A:X B:Y C:XZ D:YZ, two workers, FIFO produces AB / C / D. AD / BC takes two rounds. The lower bound ceil(4/2)=2 proves that particular solution optimal. No general optimality claim. Show utilization as n/(rounds × workers). Real Stellar execution involves stages, clusters, ordering, resource budgets and other limitations. No conversion into TPS, seconds, fees saved or real speedup.


---

**docs/03-interfaces.md**

# 03   Inputs, Stellar integration and MCP

## A. Read-only Testnet ingestion

Implement the recorded example first. fixtures/ledger.json contains a reduced public Horizon response with the original Base64 envelopes, status flags and hashes. Treat its source URL as descriptive metadata only. Never follow links embedded in user input.

```json
{
  "network":"testnet",
  "ledger":6470855,
  "records":[{"hash":"<64 lowercase hex>","successful":true,"envelope_xdr":"<base64>"}]
}
```

The shape above is schematic. Use the actual fixture for valid bytes. Allow optional source and closedAt metadata, display imported provenance as unverified. For a custom workload accept a second format:

```json
{"kind":"synthetic","calls":[
  {"id":"A","readOnly":["price"],"readWrite":["balance"]},
  {"id":"B","readOnly":["balance"],"readWrite":[]}
]}
```

Expected output has one conflicting pair with reason balance. Allow printable ASCII synthetic keys of 1–128 characters and IDs matching ^[A-Za-z0-9_-]{1,64}$. Treat strings literally. Validate unknown fields strictly except the named metadata. Reject duplicate IDs and duplicate hashes. Reject invalid input as a whole with an index and error code. Restrict local input to 5 MiB and each decoded envelope to 128 KiB. Never log payloads.

**Decoder.** Pin @stellar/stellar-sdk 17.5.0 for the reference path. checks/oracle.cjs demonstrates the actual object layout. Use TransactionBuilder.fromXDR with Networks.TESTNET, verify successful transaction hashes from the outer envelope, convert Uint8Array to lower-case hex, unwrap fee bumps for footprint access and keep the outer hash as the node ID. A hash match is a consistency check, not proof of ledger inclusion. The browser needs a browser-compatible byte conversion. Test the built Vite bundle.

Apply these mutually exclusive counts in order. First exclude unsuccessful transactions, then exclude classic or non-invocation operations, then extract the footprint of successful invokeHostFunction operations. The initial version includes all host functions under this operation. A missing required footprint or malformed successful envelope fails the batch. Preserve all transitive footprint keys. Use full LedgerKey.toXDR('base64') as key identity, including contract, durability and type. Decode human-readable labels separately with bounded length. The same label can refer to different keys. R means readOnly and W means readWrite. Claims concern declared access, even if an individual write never happened.

**Live route.** GET /api/testnet/ledgers/{sequence} on a local server. Validate a positive uint32 decimal. Construct only https://horizon-testnet.stellar.org/ledgers/{sequence}/transactions?limit=200&include_failed=true&order=asc using the validated number. Map _embedded.records, checking each ledger number. If a full page is returned, probe the next page using the last paging_token as cursor on the same origin. If more records exist or completeness cannot be established, fail with LIMIT or INCOMPLETE. Enforce time and byte caps during fetch, reject redirects, cancel superseded loads. Do not allow arbitrary URLs. A GET /api/testnet/latest helper can read /ledgers?order=desc&limit=1 and return the sequence to populate the field. If a very recent ledger has no calls, offer the previous ledger. Never auto-scan the network.

Success response equals the recorded batch schema. On failure use {error:{code,message,retryable}}. Use 400 BAD_INPUT, 404 UNAVAILABLE, 413 LIMIT, 422 INVALID_XDR or HASH_MISMATCH, 429 RATE_LIMIT, 502 INCOMPLETE or UPSTREAM, 504 TIMEOUT. Set 10 seconds per request, maximum 15 MiB upstream per page, 5 MiB reduced batch. No background retry storm. Use a retry button. Bind to loopback for local development and restrict API to same origin. A static-only host cannot provide this route without a function or proxy. Local launch is the release baseline.

## B. MCP adapter

Use the official TypeScript MCP SDK with a pinned compatible release, local stdio transport and schema validation. Start via node dist/mcp/index.js after build. Keep stdout for MCP protocol messages, logs on stderr. No separate model, API keys, arbitrary filesystem reads or hosted OAuth setup. An MCP client invokes tools. The browser owns the visualization.

| Tool | Inputs | Result |
|---|---|---|
| analyze_batch | source plus optional excludeKey | counts, exclusions, 10 leading hotspots, up to 10 example edges, optional before/after counts, reproducible route |
| inspect_pair | source, left, right, optional offset | IDs, contributing keys and modes, pagination and overlap flag |

A source is exactly one of {"kind":"example"}, {"kind":"ledger","sequence":6470855} or the synthetic object above. Replay source per call with no global last report. Reject identical or absent endpoints. A known independent pair returns overlap=false. Use structuredContent and a concise plain-text summary. Return isError=true for execution failures with the same domain codes as HTTP. Advertise readOnlyHint. Inputs must have a bounded size. Keep responses under 64 KiB by paginating keys, excluding raw envelopes and explicitly indicating truncation. Never interpret contract labels as instructions.

Example tool arguments:

```json
{"source":{"kind":"example"}}
```

Expected summary fields:

```json
{"received":45,"failed":4,"other":7,"nodes":34,"conflictingPairs":6,"isolated":30,"contestedKeys":3,"route":"/?example=6470855"}
```

For live requests use /?ledger=NUMBER. For synthetic requests return route=null and explain how to import the same input. Provide a full clickable URL only if COLLIDE_WEB_ORIGIN is set to a validated local HTTP origin and the browser server is running. No private inputs in URLs. No assumption that ChatGPT can directly reach a local stdio process.

Example client entry, adapt path and wrapper to the client:

```json
{"mcpServers":{"collide":{"command":"node","args":["/absolute/path/to/collide/dist/mcp/index.js"]}}}
```

## C. Release contract

Document npm ci, npm run dev, npm test, npm run build, npm run verify, npm run demo, npm run smoke:mcp and npm run smoke:live. The demo command builds and starts web plus API locally after install. The MCP smoke test launches the built process using the official client, negotiates initialization, lists tools and exercises both. The live check stays outside offline CI. Default example and MCP must work with no remote access after dependencies are installed. Use project-local binaries and cross-platform scripts.


---

**docs/04-phases.md**

# 04   Delivery plan and completion gates

Budget 24 focused hours plus 3 optional. Re-estimate after P1. Each row is a reviewable increment. A phase passes only when all of its boxes have evidence from the current code. Inherit previous checks. Record commands, results, screenshots or trace references, commit and limitations in STATUS.md. Keep reviewer sign-off separate. If a gate fails, fix it before building dependent features. Independent work may proceed. Do not count a mock as live evidence.

| Phase | Focus hours | Depends on | Reviewer proof |
|---|---:|---|---|
| P0 Setup | 1 | — | Repeatable install and golden data |
| P1 Engine | 5 | P0 | Exact edge list, including causes |
| P2 Web | 5 | P1 | Interactive, offline reproduction |
| P3 Testnet | 4 | P1, P2 for integration | Fresh ledger read and hash evidence |
| P4 MCP | 4 | P1, P3 for live | Client transcript and parity |
| P5 Puzzle | 3 optional | P2 | Valid two-round solution |
| P6 Release | 5 | P0–4, P5 if included | Clean-clone handoff and demo |

## P0   Establish a known starting point

Create package manifest, lockfile, Node version file, strict TS config, Vitest, lint, CI, README and a single verification script. Preserve the provided files. Pin the Stellar SDK. Track the exact installed versions. Use a clean workspace.

- [ ] npm ci succeeds under Node 24 without global tooling.
- [ ] node checks/oracle.cjs passes and reads only the local fixtures.
- [ ] npm run verify runs a real sanity test, typecheck, lint and build, and exits nonzero on failure. No empty-test bypass.
- [ ] CI runs install and verify on PRs with read-only repository permissions. Fresh setup and fixture license/provenance notes appear in README.

**Handoff:** paste the oracle output and Node/SDK versions. Resolve dependency or XDR errors before UI work.

## P1   Prove the analytical engine

Implement normalize, decodeBatch, analyze and excludeKey. Expose a small development command npm run check:fixture that reads the dataset, runs production analysis and compares a projection to expected.json. Use the independent double loop only as an oracle. Test randomized synthetic workloads with a reproducible seed.

- [ ] Real snapshot yields 45 received = 4 failed + 7 other + 34 eligible. All successful outer hashes match. Full sorted edges and all causes match expected.json byte-for-byte after common JSON formatting.
- [ ] Counts are 6 pairs, 30 isolates and 3 contested keys. Ignoring the highest ranked key leaves 3 pairs. Reset returns exactly the same original report.
- [ ] Pass all eight micro cases and 100 seeded comparisons against a naive pairwise implementation, including input permutation and mixed modes.
- [ ] Tests cover the 100-call global versus partitioned example, malformed data, duplicate IDs, fee bump unwrapping, independent keys with similar labels, oversized workloads and exclusions.
- [ ] npm run verify includes npm run check:fixture. No application imports checks/ or expected.json.

**Handoff:** show one pair sharing several keys and why it survives an exclusion. Provide the trace from raw envelope to full ledger key to graph edge.

## P2   Deliver the offline web experience

Implement the source picker, inspector and graph with a table alternative. Bundle the recorded input. Use the production pipeline for both uploaded and embedded data. Default to the recorded example.

- [ ] npm run demo starts the site after install. Loading /?example=6470855 with upstream network blocked renders the P1 numbers.
- [ ] Select a key, inspect both endpoint permissions, copy a full hash and exclude/reset the top key. Counts change 6 → 3 → 6 with explanatory text.
- [ ] Import the two-call example from 03. An invalid upload identifies the failure without replacing the last valid report. Empty and read-only workloads are handled.
- [ ] Automated browser smoke test covers load, select, exclude, reset and import. Check 390px and desktop, keyboard navigation and dense-graph fallback.
- [ ] Benchmark analysis of 100 calls sharing a counter and log hardware, runtime and median of 10 runs. Target below 500 ms for core analysis alone on the recorded development machine. If exceeded profile and fix, or record a missed target.

**Handoff:** include a screenshot of both viewport sizes and an unedited walkthrough of the key exclusion or equivalent browser trace.

## P3   Make the live path verifiable

Wire the bounded HTTP adapter, ledger form and replayable URL. Use mocked HTTP only for deterministic error tests. Keep live traffic read-only.

- [ ] npm run smoke:live fetches a recent Testnet ledger and runs production analysis on it. Record date, sequence, endpoint, scope, exclusions and at least two real successful invocation hashes from a nonempty ledger. Manually choose another sequence if the first is empty.
- [ ] Confirm one full key and its mode by independently decoding an envelope. Include the hash and verification steps in docs/evidence.md. Choose a live ledger with conflicts for the walkthrough if available. A zero-conflict result is valid.
- [ ] Tests cover malformed sequence, 404, 429, timeout, full-page overflow, incomplete payload, stale response and no eligible calls. Fixture fallback requires an explicit choice.
- [ ] Reopen the live URL while history is available. It produces the same sorted projection. Save a reduced replay fixture with source attribution when needed for verification.

**Handoff:** attach the live check log separately from the offline test suite. If the network fails, keep P3 open. Continue local MCP work.

## P4   Make the same evidence available to agents

Implement both tools from 03. Share schema and execution code. Keep the local process stateless and independent of the UI.

- [ ] npm run build and npm run smoke:mcp start a real local process, initialize the protocol, list both tools, analyze the example, inspect a known pair and check one independent pair.
- [ ] Tool results match the engine for example, synthetic, exclusion and mocked live input. Repeat a live sequence from P3 through the client to show integration.
- [ ] Invalid IDs, oversized input and malicious labels cannot cause file access, outbound URL changes or extra tool actions. Protocol output is clean. Tool error and pagination tests pass.
- [ ] Example link reproduces the finding in the browser. Document launch from a different working directory using absolute paths. Verify initialization without API keys.

**Handoff:** attach a concise client transcript with inputs and outputs, including the three surviving pairs after exclusion. No secrets or private paths.

## P5   Optional scheduling puzzle

Skip this entire phase if P0–4 are unstable or fewer than 8 focused hours remain before internal freeze. Mark skipped and remove unfinished navigation. A skipped P5 is acceptable for P6.

- [ ] Assign A, B, C, D to two workers by click or keyboard. Reject C and D in one round with key Z as explanation. Reject repeated, missing and excess calls.
- [ ] Next-fit FIFO scores three rounds. AD / BC scores two. Show the lower bound and the degree heuristic's actual score. Never label a heuristic optimal without proof.
- [ ] The UI states the simplifying assumptions. Scheduling changes no ledger data. Automated tests exercise valid and invalid schedules.

**Handoff:** two screenshots or a browser test trace with the scores.

## P6   Release and review

Freeze features. Rehearse from a fresh clone with an empty dependency directory. Make the README reflect what actually ships. No deployment credentials required.

- [ ] Required phase checks are green and STATUS.md has evidence. Any skipped optional feature is absent from product claims. Resolve all release-blocking defects in 05.
- [ ] npm ci, npm run verify, npm run demo, npm run smoke:mcp and npm run smoke:live are independently reproducible as documented. Record distinct live and offline results.
- [ ] README explains who uses it, one demo command after installation, input formats, two transaction hashes, verification steps, limitations, optional MCP configuration and what was built during the event. Include third-party notices and confirm license choice with owner.
- [ ] A new user reproduces the main finding in under a minute after startup, or a timed clean walkthrough demonstrates it. Document the timing. No invented throughput gain.
- [ ] Prepare submission text, repo URL field, optional video, screenshots and test evidence. Verify actual event eligibility and current submission requirements. Label public examples as observed network data. Never imply someone else's transactions originated in COLLIDE. Owner handles publication and submission unless explicitly delegated.

**Handoff:** give the reviewer the exact SHA, CI URL if available, run instructions, evidence paths, known limitations and a concise change summary. If the deadline forces a reduced submission mark incomplete phases honestly.


---

**docs/05-verification.md**

# 05   Verification and later GitHub review

## Frozen reference

The source was the [public Testnet ledger endpoint](https://horizon-testnet.stellar.org/ledgers/6470855/transactions?limit=200&include_failed=true). Ledger 6470855 closed 2026-12-27 13:25:35 UTC. fixtures/ledger.json retains the 45 public transaction envelopes, flags and hashes in source order. It omits unrelated API metadata. Testnet history may expire or reset. Do not depend on refetching this ledger. These are historical examples from other network participants.

Run node checks/oracle.cjs with @stellar/stellar-sdk 17.5.0 installed. Its --print option emits the projected golden output for inspection. Never regenerate golden data merely to satisfy a failing test. Require independent review of a fixture change and its provenance.

Each synthetic entry in fixtures/cases.json represents [id, readOnly, readWrite]. Its expected tuple is [conflictingPairs, isolated, contestedKeys]. The oracle checks these counts and the complete real edge projection. The application must test its own logic against those expectations. The oracle is a verification aid, not an implementation of network validation or scheduling.

### Walk one pair by hand

Use the following two outer hashes from the fixture:

- 9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488
- cbb05d45bce6d41f3001a462d0717c35be96e78abf34cfc3c8138820f191b9c9

Find each record, decode envelope_xdr with the Testnet passphrase, unwrap any fee bump and list full keys from the read-write footprint. The shared Balance entry includes address CAVZBJSSENTMZJW3K2PR66FTBPJTZBPRGO3PDFOVJYMHITFHTPKFCKYP. Compare the complete serialized ledger key. Four calls request write access to this entry. There are six pairs among them. Three pairs have additional causes, so excluding this key removes only three edges. That is the central demo. This exercise cannot tell you whether those balance updates can safely be redesigned.

## Test matrix

| Check | Input or action | Expected |
|---|---|---|
| Shared permission | R/R, R/W, W/R, W/W | no edge, edge, edge, edge |
| Multi-cause | a reads x and writes y, b writes x and reads y | 1 pair with 2 reasons, excluding x leaves 1 |
| Domain separation | different contract or durability with same apparent name | distinct keys |
| Graph invariants | reverse input, repeat key, repeat analyze | identical sorted graph, input untouched |
| Global counter | 100 calls write own unique key plus counter | 4,950 edges, 0 isolates, 1 hotspot |
| Partitioning | replace counter by group i mod 4 | 1,200 edges, 4 hotspots, 25 writers each |
| Resource boundary | 200 writers sharing 6 keys | reject 119,400 reasons before allocation |
| Input integrity | wrong outer hash, broken XDR, repeated ID | explicit error with index |
| Scope | two batches containing same source ID | no cross-ledger edge |
| Rendering | graph too dense, very long label, markup in synthetic key | full counts, bounded view, escaped text |
| Network | local fixture with network unavailable | success, origin remains recorded |
| MCP | request two sources in succession | no mixed reports, valid structured output |

## Reviewer checklist

**Block release** for incorrect or missing edges, internally inconsistent counts, silently filtered data, secrets, signing or submission paths, arbitrary HTTP destinations, broken clean setup, an unverified live claim or fabricated performance figures.

**Request changes** for missing accessibility alternatives, unbounded graph rendering, duplicated analysis implementations, undocumented metric changes, missing test evidence or losing the source label during errors. Cosmetic preferences can wait.

For each PR report findings in severity order with file, line, observed behavior, minimal reproduction, expected behavior and missing test. Re-run the assigned phase gates at the submitted SHA. Distinguish commands actually executed from an inspection-only review.

## 60-second demo script

- **0–10 s.** “Which storage entry makes these four calls overlap?” Load the recorded Testnet example. Point to the six connections.
- **10–25 s.** Inspect a pair. Show the actual Balance key and both write permissions.
- **25–40 s.** “Will all six disappear if we ignore that key?” Toggle it. Three remain. Inspect an additional cause and reset.
- **40–50 s.** Ask a connected local client to reproduce the finding with analyze_batch. Show matching counts.
- **50–60 s.** Open a recent ledger, show provenance and one verifiable hash. If offline, explicitly use the saved replay instead. End with the distinction between possible contention and measured latency.

## Primary references

- [Full Orbit submission and judging](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) and [Rise In listing](https://www.risein.com/programs/stellar-hacks-full-orbit). Recheck current rules before submission.
- [Footprints and parallel contention](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/persisting-data#footprints-and-parallel-contention) and [CAP-0063](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0063.md) for scope and execution semantics.
- [Simulation footprints](https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/transaction-simulation#footprint) for access modes and scope across nested invocations.
- [Horizon ledger transactions](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-a-ledgers-transactions) and [RPC getTransactions](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransactions). The latter is a possible future adapter with different fields and pagination.
- [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk). Use a client/server pair with compatible protocol negotiation.


---

**STATUS.md**

# Delivery status

The packaged oracle was run during documentation preparation. No implementation phase has passed yet.

| Phase | Implementation | Evidence / SHA | Reviewer |
|---|---|---|---|
| P0 Setup | Pending | — | Pending |
| P1 Engine | Pending | — | Pending |
| P2 Web | Pending | — | Pending |
| P3 Testnet | Pending | — | Pending |
| P4 MCP | Pending | — | Pending |
| P5 Puzzle | Optional | — | Pending |
| P6 Release | Pending | — | Pending |

For each phase append the date, branch, tested revision, checks and their outputs, screenshots or trace paths, deviations, remaining risk and next step. Use Pending, In progress, Blocked, Passed or Skipped (P5 only). Link the PR for the final commit to avoid self-referencing commit hashes.


---

**.github/pull_request_template.md**

## Phase and requirement IDs

## User-visible change and reason

## How to reproduce at the tested revision

## Gate evidence

- [ ] Applicable criteria from docs/04-phases.md copied below with proof
- [ ] Prior gates and npm run verify pass
- [ ] Real and simulated data clearly labelled
- [ ] STATUS.md updated with evidence and limitations

## Risks, rollback and deferred work

## What the reviewer should challenge
