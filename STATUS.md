# Delivery status

P0 through P5 passed local checks. The external review of `a0606f8` requested targeted changes. See P6.3 for the latest evidence. Earlier entries preserve the review history.

| Phase | Implementation | Evidence / SHA | Reviewer |
|---|---|---|---|
| P0 Setup | Passed | [Local checks](#p0-setup) · tree `2919e7d` | Local pass |
| P1 Engine | Passed | [Local checks](#p1-engine) · tree `ef61770` | Passed |
| P2 Web | Passed | [Local checks](#p2-web) · tree `4517bce` | R2 verified on 4b05628 |
| P3 Testnet | Passed | [Live and offline checks](#p3-testnet) · tree `37960ca` | Passed |
| P4 MCP | Passed | [Client checks](#p4-mcp) · tree `3e00386` | R3 verified on 4b05628 |
| P5 Puzzle | Passed | [Scheduling checks](#p5-puzzle) · tree `db9cdef` | Passed |
| P5.5 Voting | Passed locally | [Wasm experiment](#p55-controlled-voting-comparison) · `995786a` | Pending |
| P6 Release | In progress | [Rehearsal](#p6-release) · [review fixes](#p61-review-fixes) · [follow-up](#p62-release-recheck) | Changes requested |

For each phase append the date, branch, tested revision, checks and their outputs, screenshots or trace paths, deviations, remaining risk and next step. Use Pending, In progress, Blocked, Passed or Skipped (P5 only). Link the PR for the final commit to avoid self-referencing commit hashes.

## P0 Setup

2026-12-27 · `master` · base `373cdab` · tested Git tree `2919e7dc4e7fb83cb8a956b05ccd9d9b8bb96137` before this status update.

- Windows x64, Node 24.24.0, npm 11.21.3, Stellar SDK 17.5.0, TypeScript 7.1.2, Node types 24.19.5, Vitest 5.1.2 and Oxlint 1.99.0. The lockfile records all resolved versions.
- `npm ci` installed 82 packages in a clean export of the staged files. The initial audit flagged the SDK's Axios 1.20.0 dependency. A scoped override selects 1.22.0 for this SDK version. See the [signal cleanup](https://github.com/advisories/GHSA-6746-99mh-37fc) and [URL handling](https://github.com/advisories/GHSA-26pv-57r2-4g6r) advisories. After reinstall, `npm audit` reported 0 vulnerabilities.
- `node checks/oracle.cjs` printed `Oracle passed. Compared full edge list and all synthetic counts.` The `--print` projection had 34 eligible calls, 6 pairs, 30 isolates and 3 contested keys. All 8 synthetic cases matched. The oracle and fixtures are unchanged.
- `npm run verify` passed offline in the workspace and with npm offline in the clean export. The oracle, strict typecheck, lint, both Vitest tests and build passed. A separate import of `dist/stellar/hex.js` confirmed the emitted code preserves leading zeroes. A temporary failing test produced exit 1 and prevented the build. It was removed before the passing runs.
- [PR workflow](.github/workflows/verify.yml) validated with actionlint 1.7.12. It requests only `contents: read` and runs `npm ci` and `npm run verify`. Both commands ran locally with `CI=true`. No hosted Ubuntu run or reviewer sign-off yet.

## P1 Engine

2026-12-28 · `master` · base `58f799b` · tested Git tree `ef6177027f5fa55c0918181cc80e86cff42b27fb` before this status update.

- Node 24.24.0 and Stellar SDK 17.5.0. A clean export passed `npm ci` (82 packages, zero audit findings) and `npm run verify` with npm offline. Oracle, strict typecheck, lint, Vitest (20/20), build and compiled fixture comparison passed. The existing fixtures and oracle are unchanged.
- `npm run check:fixture` decoded 45 records. Four failed, all 41 successful outer hashes matched, seven other transactions were excluded and 34 calls remained. The full sorted projection matched the frozen JSON after common serialization. Six pairs, 30 isolates and three contested keys.
- [Pair trace](README.md#reproduce-a-conflict-offline) covers records 35 and 30. Removing Balance from the model leaves three pairs and 31 isolates. Each surviving pair shares two distinct Reserve writes. Reset reproduced the original report exactly.
- All eight micro cases and 100 seeded comparisons (seed 6470855) passed, including reversed order and mixed modes. The 100-call global counter produced 4,950 pairs versus 1,200 across four partitions. The 119,400-reason input was rejected. Tests also cover fee bumps, missing footprints, malformed batches, duplicate IDs, key identity and exclusions.
- The findings concern declared access. Browser compatibility and live network behavior remain untested at this phase. Next is P2, the offline web inspector. Allow about five focused hours for P2 and 13 more for P3, P4 and P6, excluding the optional puzzle.

## P2 Web

2026-12-28 · `master` · base `95fc36f` · tested tree `4517bceaebffb3c420ddd8233ea4c21569eae95b` before this status update.

- A clean export passed `npm ci` (92 packages installed, zero audit findings), `npm run verify` with npm offline (oracle, strict types, lint, 20/20 tests, exact fixture comparison, Vite build) and `npm run smoke:web`. Chrome 159 ran the built site with all requests outside the loopback preview blocked.
- `npm run demo` initially served the wrong directory. After sharing the Vite configuration with the test preview, Chrome opened `/?example=6470855` on 127.0.0.1 port 4173 and displayed 34 eligible, 6 pairs, 30 isolated and 3 contested keys.
- [Desktop](docs/p2/desktop.png) and [390px](docs/p2/mobile.png) checks covered graph and keyboard table selection, expanding isolates, [pair permissions and copying a full hash](docs/p2/pair.png), [exclusion](docs/p2/excluded.png) and [reset](docs/p2/reset.png). The [browser trace](docs/p2/trace.json) records the rendered state at each step. Excluding Balance keeps A, C and D connected through both Reserve keys. Reset restores all six pairs.
- The browser test also exercised a two-call synthetic import, invalid file recovery, empty and read-only batches, escaped markup, and pagination and neighborhood selection with 4,950 edges.
- `npm run bench` measured a **5.15 ms median** over 10 core-only runs with 100 calls sharing a counter (4,950 pairs). Intel Core i7-13620H, Windows x64, Node 24.24.0. Target below 500 ms.
- Vite warned about the JS chunk exceeding 500 kB and Lucide's client directives. No browser errors occurred in the smoke run. Hosted CI and other browser engines remain unverified. Next is P3, bounded read-only Testnet ingestion.

## P3 Testnet

2026-12-28 · `master` · base `cc71a12` · tested tree `37960ca5cfd8bb6938e8b3f6be049867a997082f` before this status update.

- **Live** — `npm run smoke:live -- 6481194 --save` found 58 eligible calls, 65 conflicting pairs and 80 contested keys. `npm run smoke:live` independently selected 6481259 and found 45 calls and 50 pairs. [Evidence](docs/evidence.md) includes the endpoints, exclusions, UTC times, full hashes and shared write.
- **Browser** — With `npm run demo` running, `node scripts/replay-live.mjs 6481194` matched the saved report and rendered counts on two fresh live loads at 1440px and 390px. Live replay depends on Testnet retention.
- **Offline** — Clean Windows export with Node 24.24.0 passed `npm ci` (zero audit findings), `npm run verify` with npm offline (26/26 tests, oracle, typecheck, lint, exact P1 fixture and build), and `npm run smoke:web`. Deterministic checks covered limits, malformed sequences, incomplete pages, redirects, upstream failures, timeout, stale responses, retry, empty ledgers and explicit reset. The original P0 fixtures and oracle are unchanged.
- The first independent replay test assumed v1 outer envelopes. Both transactions are fee bumps. After correcting the test and walkthrough, `npm test -- tests/replay.test.ts` verified the outer hashes and the inner write keys. The production decoder already handled both.
- P2 build warnings remain. No hosted CI result or reviewer sign-off yet. Next is P4, the local MCP adapter and browser parity checks.

## P4 MCP

2026-12-28 · `master` · base `99704fa` · tested tree `3e00386b6ebcc3cc40cc6f0b9efbd16b0d61bf81` before this status update.

- Node 24.24.0, MCP SDK 1.32.3 and Zod 4.6.7. `npm run build` produced the stdio entry at `dist/mcp/index.js`. A clean export passed `npm ci` (zero audit findings), `npm run verify` (32/32 tests, oracle, types, lint, fixture comparison and build), `npm run smoke:mcp` and `npm run smoke:web` with npm offline.
- The official client launched the server from a different directory without API keys. Initialization, both read-only tool listings, structured results, domain errors and clean protocol output passed. The [transcript](docs/mcp.md) shows the 6 → 3 exclusion, three surviving pairs, a three-cause inspection and an independent pair. Chrome followed the returned example link and reproduced the four metrics.
- Synthetic and mocked live checks covered engine parity, reversed endpoint modes, pagination, the response budget, invalid IDs, oversized requests, untrusted labels, fixed upstream destinations and the optional local origin check.
- Online `npm run smoke:mcp -- --live` first hit the 10-second Horizon timeout. Retries at 04:04 and 04:08 UTC matched ledger 6481194 with 58 eligible calls, 65 pairs, 20 isolates, 80 contested keys and seven causes on the inspected pair.
- Testnet retention, existing Vite warnings, hosted CI and owner review remain open considerations. P5 is optional. P6 is the next required phase.

## P5 Puzzle

2026-12-28 · `master` · base `782ce95` · tested tree `db9cdefd67a7060582b23aef0225441b75e967d7` before this status update.

- Node 24.24.0 on Windows x64. `npm run verify` passed offline, including the oracle, typecheck, lint, 37/37 tests, exact fixture comparison, TypeScript and Vite build. `npm run smoke:mcp` and `npm run smoke:web -- --puzzle-evidence` passed. No dependency changes.
- The [390px conflict check](docs/p5/conflict.png) rejected C and D together on key Z. Browser checks also covered missing calls, duplicate prevention, removal, reset and adding a third round. Unit tests rejected excess workers, excess calls, duplicate IDs and incompatible permissions.
- [Desktop comparison](docs/p5/solved.png) shows next-fit FIFO A+B / C / D in three rounds (4/6 slots, 67% rounded) and degree order C+B / D+A in two (4/4 slots, 100%). The [keyboard solution](docs/p5/mobile.png) placed A+D / B+C. The two-worker capacity bound proves two rounds optimal here. A separate six-call test confirms the heuristic can lose.
- Chrome opened `http://127.0.0.1:4173/#puzzle` and returned to the original 34-call, six-pair report. The puzzle uses synthetic inputs and equal-duration rounds. It does not predict Stellar execution speed.
- Existing Vite warnings remain. Hosted CI and owner review are pending. Next is P6 release verification, including the clean-clone rehearsal and fresh live checks.

## P6 Release

2026-12-28 · `master` · clean local clone of `d59b36accc5515f5b4cee01960b18910d9304df5` on Windows x64 with Node 24.24.0. P6 changes only documentation, notices and evidence.

- **Installation** began with no node_modules. `npm ci` installed 178 packages and reported zero vulnerabilities.
- **Offline rehearsal** with npm offline mode after installation. `npm run verify` passed the independent oracle, strict types, lint, 37 tests in seven files, compiled fixture comparison and production build. Vite warned about a 646.59 kB JS chunk and Lucide directives. `npm run smoke:mcp` passed stdio checks. `npm run smoke:web` passed desktop, mobile, keyboard, import, dense graph, exclusion, reset and puzzle checks with external browser requests blocked.
- **Demo** started with `npm run demo` on loopback port 4173. A paced automated Chrome run allowed only this origin. From navigation after startup, the [three-key pair](docs/p6/pair.png) appeared at 5.24 s, [Balance exclusion](docs/p6/excluded.png) at 15.35 s and the two surviving Reserve causes at 21.07 s. Reset finished at **26.29 s**. Calls / pairs / isolates / keys went from 34 / 6 / 30 / 3 to 34 / 3 / 31 / 2 and back. See [timings](docs/p6/timing.json) and [silent screenshot sequence](docs/p6/walkthrough.mp4). This measures scripted interactions with reading pauses, excluding build and server startup.
- **Online checks** ran separately. At 09:43:57 UTC `npm run smoke:live` observed [ledger 6485474](https://horizon-testnet.stellar.org/ledgers/6485474/transactions?limit=200&include_failed=true&order=asc). Of 42 transactions, one failed, 15 were out of scope and 26 were eligible, with 29 pairs, 16 isolates and 30 contested keys. At 09:44:10 UTC `npm run smoke:mcp -- --live` matched ledger 6481194 with 58 calls, 65 pairs, 20 isolates, 80 contested keys and seven causes on the inspected pair. Testnet history can expire.
- **Release decision** remains pending. The [submission draft](docs/submission.md) covers event requirements and ownership of observed data. The owner deferred the project license. Check redistribution rights, individual eligibility and organizer acceptance of read-only evidence before submission. The GitHub repo is public but these commits remain local. No hosted CI URL, publication or submission.

## P6.1 Review fixes

2026-12-28 · The [reviewed revision](https://github.com/rafliad/Collide/commit/a0606f8689b09e85549617ae9bcb2ca2eeda5396) is now public on master (verified with git ls-remote). The external reviewer confirmed the engine and requested changes. GitHub returned zero workflow runs for this SHA. Publication of this revision implies neither approval nor event submission.

- R2 · [Before](docs/review/before.png) and [after](docs/review/after.png) at 390px on ledger 6481194. Unique visible identifiers increased from 78 to 80. `npm run smoke:web -- --review-evidence` checked all four affected keys against their full copied values and verified stable identifiers through exclusion/reset.
- R3 · `npm run smoke:mcp` passed without proxy settings, including environment allowlist assertions. A temporary loopback CONNECT proxy restricted to Horizon recorded one tunnel from the live script at 10:04 UTC. Summary and pair inspection matched 6481194 (58 calls, 65 pairs, 20 isolates, 80 contested keys, seven causes). No private CA was required.
- R4 · Updated the submission draft. Node 24.24.0 `npm run verify` passed 37 tests, the complete fixture comparison and build with existing Vite warnings. No engine change. Final clean checkout, hosted CI, license, organizer response and owner approval are tracked separately.

## P5.5 Controlled voting comparison

2026-12-28 · [Reproduction and example inputs](experiments/voting/README.md) · local experiment passed. No deployment or Testnet votes. Reviewer approval pending.

- Rust 1.99.1, Stellar CLI and Soroban SDK 30.1.0. Direct Cargo Wasm compilation required the Stellar CLI. Initial snapshot assertions exposed one temporary authorization nonce per vote plus one at Wasm registration. The test now checks them separately and retains all other differences.
- `node experiments/voting/run.mjs` built and ran both Wasm variants in the SDK host, then repeated with Cargo offline. Regenerated batches and all 104 aliases matched. Each variant accepted the same 100 synthetic voters for candidate 7 and rejected 200 duplicates. Authorization was mocked. `cargo fmt --check` and Oxlint passed.
- One shared counter produced 4,950 conflicting pairs. Four counters with 25 writers each produced 1,200. The full keys identify the shared count for vote000 / vote001 in the global layout and vote000 / vote004 in the partitioned layout. `npm run smoke:web` verified both imports, exclusion and reset. These are application state changes in a local experiment, without network or throughput claims.

## P6.2 Release recheck

2026-12-28 · Fresh local clone of `995786a34f7a7de499dbea706b2384d1e5db4ece` with no dependencies present. This follow-up changes CI, documentation, notices and timing evidence only.

- Windows x64, Node 24.24.0. `npm ci --prefer-offline --no-audit` installed 178 packages. With npm offline, `npm run verify` passed the oracle, types, lint, all 37 tests, exact fixture projection and production build. Existing Vite warnings remain. `npm run smoke:mcp` and `npm run smoke:web` passed, including both synthetic voting imports and all four formerly ambiguous keys.
- `npm run demo` started on 127.0.0.1:4173. The [paced Chrome check](docs/review/timing.json) reached Balance exclusion at 16.79 seconds, inspected a surviving pair at 22.89 seconds and reset at 28.55 seconds after navigation. The recorded pair count went 6 → 3 → 6. The browser allowed only that local origin.
- Separately, `npm run smoke:live` observed [Testnet ledger 6485831](https://horizon-testnet.stellar.org/ledgers/6485831/transactions?limit=200&include_failed=true&order=asc) at 10:13:40 UTC. Of 45 transactions, eight failed, 22 were outside scope and 15 were eligible. One pair shared one contested key, leaving 13 isolates. These transactions came from other participants.
- The workflow now covers PRs and master pushes. The local YAML syntax check passed. Hosted CI evidence and reviewer approval remain pending. The [organizer question and owner checklist](docs/submission.md#owner-checklist-before-submission) remain open. No owner license selected. Registration, individual eligibility and submission unverified.

## P6.3 · Voting evidence and release preparation

December 29, 2026 · release/voting-demo based on 4b05628. R2 and R3 passed the previous re-review. Original code now uses MIT. The [Testnet evidence](docs/testnet.md) documents the project's own transactions. See [deployment instructions](docs/hosting.md) for optional hosting.

- Node 24 verification passed locally with 40 tests. Browser smoke passed using the available headless Chromium, including mobile comparison, exclusion and reset. Live ledger 6496013 and live MCP replay 6481194 succeeded.
- Rebuilt both local Wasm variants with Stellar CLI 30.1.0 and Rust 1.101.0. Both workload tests passed. All 12 Testnet receipts verified online.
- Wrangler 4.177.0 dry run succeeded. No public web deployment or event submission. Hosted CI, owner review, third-party redistribution checks and final event eligibility remain separate.

## P6.4 · Vercel hosting preparation

December 29, 2026 · release/vercel based on 5876b6e. Replaces the optional Cloudflare adapter and deployment guide with Vercel Vite hosting and two Node.js 24 functions. The local MCP and analysis engine are unchanged. The browser uses the same fixed ledger query endpoint locally and on Vercel; the old path remains accepted by the local API. Hosted responses above 4 MiB return a structured LIMIT error rather than partial data.

- Node 24: `npm run verify` passed (41 tests), including both actual function exports, malformed/cross-origin requests, retry status and response-size rejection. Production build passed with the existing Vite warnings.
- `npm run smoke:web` passed (local headless Chromium); `npm run smoke:mcp -- --live` and `npm run smoke:live` passed (live ledgers 6481194 and 6501048).
- Built each API function separately with @vercel/node 44.0.0 and loaded the generated Node.js 24 bundles. The latest and ledger functions returned 200 for live Testnet ledger 6501073 (25 records), and the invalid sequence returned structured HTTP 400.
- Full `vercel build` requires linked project settings; no account was linked, no public deployment attempted, and the real hosted URL remains to be verified by the owner. See [Vercel hosting guide](docs/hosting.md). Hosted CI and owner approval remain separate.

<<<<<<< HEAD
## Galaxy renderer migration (review pending)
- P0 baseline verify passed, 41 tests. Inventory and captures in docs/rebranding.md.
- P1 strict typecheck and build passed. Local Vite dev Chrome rendered one canvas with 34/6/30/3. Three.Clock deprecation warning.
- P2 four projection tests passed including 19,900 links. Chrome preview selected a three-cause galaxy link, excluded Balance, inspected both Reserve causes and reset to six links (reduced motion).
- P3 desktop and 390px Chrome screenshots reviewed. WebGL reduced-motion flow and forced 2D regression passed, including 80 keys, puzzle, voting, invalid and oversized imports. Adjusted fallback legend contrast and vertical touch scrolling for final recheck.
- P4 clean npm ci, verify (45 tests), build, smoke:web and smoke:mcp passed. Live Horizon 6502726 returned 17 calls and one pair. Repeated verify and web smoke after adding the bundled notices link. Production notice hash matched. See docs/rebranding.md for evidence. Vercel cloud build untested (no linked project). No deployment or submission.
=======
## P6.5 · Vercel TypeScript build hotfix

December 29, 2026 · based on the merged PR #2 (c43b2d2). The reported Vercel build failed with TS2688 for the root project's Node and Vite type libraries. Reproduced both diagnostics using TypeScript 7.1.2 with a temporary project outside the repository, matching the Vercel native compiler invocation.

- Added the nearest function-specific `api/tsconfig.json`: no ambient package types, explicit standard web API libraries. Root/local TypeScript settings are unchanged.
- Added `npm run check:hosted-build` to `verify`; both endpoints compile from isolated temporary projects and return structured 400 errors from their emitted code.
- `npm run verify` (41 tests) and `npm run smoke:web` passed. With separate source and work directories, @vercel/node 44.0.0 compiled both endpoints without TS2688; emitted bundles returned 200 for live Testnet ledger 6501254 (27 records), and invalid sequence returned 400.
- The owner's Vercel redeployment remains unverified; no account or project was linked.
>>>>>>> 9aaa9eea37104d49f268c5be6439a8cabc8c7dfe
- P3 full-screen revision after f7afe9d. npm run verify passed (45 tests, hosted compilation and production build) after fixing a lint warning in the imported texture helper. npm run smoke:web -- --galaxy-evidence passed. Chrome confirmed 1440×900 and 390×844 canvases, panel collapse/reopen, preserved selection, Data, Table / 2D, Escape, exclusion and reset. Updated review captures and silent walkthrough in docs/galaxy. Pending owner review.
- P3 orbital motion revision. npm run typecheck, npm run build, npm run verify (46 tests including moving endpoints, both hosted handlers) and npm run smoke:web passed. Chrome exercised line picking outside the badge, pause/resume, reduced motion, intro skip, reload and the existing exclusion, voting, puzzle and fallback flows. Captured the first-load and focus sequence in docs/galaxy/orbits.mp4. Local review only.
- P3 startup optimization. npm run verify passed (48 tests, both hosted handlers, fixture and production build). npm run lint and npm run smoke:web passed with cold route request checks, delayed scene, line picking and fallback. Production JS measured using Node gzipSync fell from 192,529 to 93,479 bytes for the entry and from 444,666 to 344,062 bytes including the galaxy. The 3D chunk still triggers the Vite size warning. Local review only.

### P4.1 · Local developer MCP

Implementation ready for review. Node 24 verification passed (50 tests, fixture parity, hosted compilation and Vite build). One intermediate run timed out on mocked ledger parity, then passed on rerun without changing the timeout. The offline SDK smoke test exercised four tools, including 4,950 → 1,200 potential pairs, 3,750 removals and zero additions. Generated config resolves to the local Node binary and built server. No live ledger or hosted MCP was required or tested for this change.

Review with [Connect MCP](docs/mcp.md) and run the voting prompt. Next investigate capture of representative invocations per the [roadmap](docs/developer-direction.md).

### P4.2 · Footprint capture

Live unsigned Testnet simulation returned 3 vs 6 read-only keys for total(7) at ledger 6511659. Four calls per layout at ledger 6511662 produced 6 vs 0 potential pairs using the engine. See [capture instructions and limits](docs/capture.md). The recorded receipt adapter preserves original key identity. No signed transactions or persistent changes occurred.

Review by importing the two saved vote captures, inspecting the shared counter and running npm run smoke:mcp. Next phase is the standalone comparison CLI.

## P4.3 CLI and developer guide

2026-12-30 · feat/p4-3-collide-cli on ddec462 · local verification passed, reviewer pending.

- npm run verify passed including 56 tests, isolated hosted compilation, CLI smoke and production build. npm run smoke:mcp passed. Browser verification runs separately in GitHub Actions.
- CLI and stdio MCP agreed on counts and changed pair samples for 100 synthetic votes (4,950 → 1,200) and four saved simulations (6 → 0). The CLI smoke runs outside the checkout and checks exits 0, 1 and 2.
- Live unsigned Testnet simulation of typed total(7) returned ledger 6511794. Four typed votes per layout returned six potential conflicts at 6511798 and zero at 6511799. Reversing the comparison failed a zero-point threshold. Sequential simulation can observe different state.
- Follow the [CLI walkthrough](docs/cli.md). P4.4 will regenerate workloads from revisions for pull request checks.

## P4.4 Voting pull request comparison

2026-12-30 · feat/p4-4-voting-check on 4980951 · local rehearsal passed, reviewer pending.

- Built both revisions with Stellar CLI 30.1.0 and Rust 1.99.1. Two disposable local commits changed the partitioned SHARDS constant from four to one and restored it. With a zero-point ceiling, the regression returned 1 (1,200 → 4,950 conflicting pairs) and the repair returned 0 (4,950 → 1,200). No contract changes are included here.
- Local verification includes 56 tests, CLI/MCP parity and invalid trace tests. See [the walkthrough](docs/pr-checks.md) for reproduction, threshold setup and coverage. GitHub Actions verifies the submitted revisions separately.
- This adapter profiles changed persistent entries in the fixed voting workload. It misses read-only access and unchanged writes. Next consider a second contract adapter before generalizing distribution.

## P4.5 Standalone preview

2026-12-30 · feat/p4-5-standalone-preview on 02d24ea · local checks passed, reviewer pending.

- npm run verify passed with 56 tests. npm run smoke:mcp passed.
- npm run pack:preview and npm run smoke:preview passed. An isolated install with an empty npm cache reproduced six to zero pairs and three to six total-query reads from saved Testnet simulations. The starter refused a second initialization. Reversing the workload failed the zero-point policy. Both MCP entry points exposed four tools and reported 3,750 removed synthetic pairs.
- See the [preview walkthrough](docs/preview.md). No public registry release. Next simplify profiling user scenarios.

## P4.6 Guided Testnet profiling

2026-12-30 · feat/p4-6-profile on 314b36e · local checks passed, reviewer pending.

- npm run verify (56 tests), smoke:mcp, pack:preview and smoke:preview passed. The isolated archive test uses simulated RPC responses to exercise typed input, numeric retries, output protection, retargeting and saved reports.
- Unsigned live simulation returned six potential conflicts on ledger 6515149. Replaying the saved scenario with --contract against the partitioned deployment returned zero on 6515161. Network state can differ between runs.
- Follow the [profile walkthrough](docs/preview.md#profile-your-own-testnet-contract). Developers supply the method signature and public inputs. Next expose onboarding in the explorer.

## P4.7 Explorer onboarding

2026-12-30 · feat/p4-7-get-started on b0944d9 · local checks passed, reviewer pending.

- Open Get started and exclude Balance in the recorded example. The engine reduces six edges to three without changing the main workspace. Choose CLI or MCP for a direct package download and copyable commands.
- npm run verify (56 tests), smoke:mcp and smoke:preview passed. Local browser checks used a separate Chromium executable because the Playwright browser download failed. Tested desktop and mobile copy actions, verified archive bytes and inspected header layouts down to 320px. CI runs the standard browser suite.
- Package remains a preview. No npm publication or hosted MCP. Verify registry ownership before distribution.

## P4.8 Hosted preview and npm release preparation

2026-12-30 · feat/p4-8-distribution on fd3e20b · registry publication pending, reviewer pending.

- Ran the hosted archive via npx in a fresh directory with an empty npm cache. Demo and init passed. Live profile reported six conflicting pairs and Count at Testnet ledger 6515373.
- Local verify (56 tests), smoke:mcp and smoke:preview passed. A separately packed @collide-official/cli@0.1.0 passed isolated installation, both MCP launch paths, profiling and npm publish --dry-run.
- [Release steps](docs/release.md). The owner selected @collide-official. An isolated global installation ran collide demo. Publication requires an authenticated maintainer, and the post-publication install remains open. The website uses the hosted archive.

## P4.9–P4.12 Contract discovery through visual comparison

2026-12-30 · feat/p4-9-12-contract-profiler on 2c8c662 · implemented, reviewer pending.

- P4.9 and P4.10. Discovered vote and total from the deployed Testnet interface. Generated four deterministic voters for candidate 7 and reviewed them before unsigned simulation. Complex inputs still require manual scenarios.
- P4.11. Six of six pairs shared Count at ledger 6518753. Removing that sole cause leaves zero in the model. The advice suggests testing partitioning and checking read costs.
- P4.12. Replayed identical calls against the partitioned contract at ledger 6518755. The standalone report showed six removed and zero added. Different ledgers and a small generated sample limit the inference to these footprints.
- npm run verify (60 tests), smoke:mcp, smoke:preview and browser smoke passed locally. Used a local Chromium executable for Playwright. Fixed a two-file loading race and increased the mocked MCP parity test timeout after a parallel timeout.
- [Reproduce the experiment](docs/discovery.md) or open Get started → Compare → Try saved Testnet votes. Next, review with a representative developer workload. Registry publication remains deferred.

## P4.13–P4.16 Reviewing regressions hidden by a flat rate

2026-12-30 · feat/p4-13-16-regression-review on b2ce2a1 · implemented, reviewer pending.

- P4.13. The shared engine counts both endpoints across all 19,900 pairs in the dense 200-call test, independently of the ten-pair display sample.
- P4.14. The synthetic swap keeps both entry totals flat. Bob gains one read-only and one writable entry. Alice loses one of each.
- P4.15. The rate stays at 1/3. Rate-only passes. Each optional zero limit fails independently, equality passes and invalid input exits 2.
- P4.16. [Run the starter](docs/starter.md#catch-a-regression-with-a-flat-conflict-rate) and expand alice in Call impact. The lost peer is bob and the new peer is cara. These are footprint counts only.
- Local npm run verify passed (62 tests) with three CPUs after a ledger replay timed out under higher parallelism. No timeouts changed. CLI and stdio MCP agreed on both synthetic and saved simulation comparisons. Next, review limits against a representative project workload.
- P3 galaxy rendering. In local Chrome, 34 calls on ledger 6470855 took 15 WebGL draws per frame instead of 84 at 1120x700 and emulated 390x844. Both versions averaged about 17 ms per frame. Artificial 20 FPS pacing reduced the mobile canvas to 334x724, then it recovered to 590x1278 and pair inspection passed. Verified intro and viewport screenshots, npm run verify (62 tests), npm run smoke:web including direct planet and line picks, npm run lint and git diff --check. Pending physical device review.
- P3 dense voting galaxy. Capped key radii, spread planets across lanes and attenuated overlapping lines. npm run verify passed (63 tests including 60 simulated seconds of clearance for all 100 votes and 4,950 edges). Chrome desktop and emulated phone checks covered both voting layouts. npm run smoke:web passed standalone including selecting an outer vote. An earlier run during concurrent captures saw a 0.28 px paused badge shift. Pending owner review.

## P4.17 Native developer documentation

2027-01-01 · Review pending. Open /docs from Get started or Guide. Search for mcp-config, reload the MCP chapter and copy the setup commands. Local route checks returned 200 for both slash forms and the assets in dev and preview. 62 unit tests passed. Browser checks run in CI because this workspace lacks a working Chromium binary. Hosted deployment remains unverified.

## P4.18 Shared identity

2027-01-01 · Review pending. Explorer, arrival animation, docs and both favicons reference /collide.svg. Verify the header mark remains visible on narrow phones. Browser assertions check the shared path on both pages.

## P4.19 Direct documentation navigation

2027-01-01 · Review pending. Docs opens the first-party guide, GitHub opens the repository, and Get started retains the notices. Map controls and color meanings are in /docs#explorer. Verify desktop and phone navigation in browser smoke tests.

## P4.20 Public npm onboarding

2027-01-02 · Registry install verified, reviewer pending. Ran npx --yes @collide-official/cli@0.1.0 demo and init with a fresh cache on Node 24. Saved simulation results went from six conflicting pairs to zero. Loaded the exact documentation configuration via stdio from the warm cache offline, listed all four tools and called compare_batches on synthetic votes (4,950 to 1,200 pairs). The preview remains a separate development download. No hosted MCP endpoint is advertised.

## P7.1–P7.10 Remote MCP

2027-01-02 · One review on 7a85478. Implementation complete, activation and hosted verification pending.

- P7.1–2. Shared server factory keeps the local four-tool surface and adds a ten-tool Streamable HTTP endpoint. SDK loopback discovery and calls passed.
- P7.3. Tested origin rejection, byte cap, batch rejection, disabled mode, unavailable quota backend and inclusive budget boundaries with mocked counters. Real shared Redis verification remains open.
- P7.4. Get started and /docs#remote include the URL, local fallback and privacy boundaries.
- P7.5–8. npm run smoke:remote -- --live exercised discovery, generation, simulation and profiling over loopback against Stellar Testnet. Four generated votes at ledger 6564507 produced six potential conflicts. Fixture version also passed.
- P7.9–10. Verified recommendations and documentation with the SDK. MCP Inspector CLI independently listed ten tools against the local HTTP service. Raw HTTP test listed tools and requested privacy information. Local npm run verify passed with 67 tests. See docs/remote-mcp.md for production enablement, verification and rollback. No production secrets configured, no deployment or publication performed.
