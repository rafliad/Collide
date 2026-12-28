# Delivery status

P0 and P1 have local verification evidence. The first hosted pull request run and independent review are pending.

| Phase | Implementation | Evidence / SHA | Reviewer |
|---|---|---|---|
| P0 Setup | Passed | [Local checks](#p0-setup) · tree `2919e7d` | Pending |
| P1 Engine | Passed | [Local checks](#p1-engine) · tree `ef61770` | Pending |
| P2 Web | Pending | — | Pending |
| P3 Testnet | Pending | — | Pending |
| P4 MCP | Pending | — | Pending |
| P5 Puzzle | Optional | — | Pending |
| P6 Release | Pending | — | Pending |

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
