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
