# Delivery status

P0 has local verification evidence. The first hosted pull request run and independent review are pending.

| Phase | Implementation | Evidence / SHA | Reviewer |
|---|---|---|---|
| P0 Setup | Passed | [Local checks](#p0-setup) · tree `2919e7d` | Pending |
| P1 Engine | Pending | — | Pending |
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

Next is P1. Implement the independent engine and compare every pair and cause with the reference. The current counts come from the oracle.
