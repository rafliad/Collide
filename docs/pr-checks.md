# Catch voting contention in a pull request

Open **Checks → COLLIDE voting → contention** and follow the run to its summary. Download **collide-voting** from the run's artifacts for the full JSON report, including commit IDs, the two rates and samples of up to ten added and ten removed pairs. Reports are retained for seven days, including policy failures.

## What runs

Each pull request compares the event's base and head commits. The workflow uses a read-only checkout without persisted credentials, no deployment keys and no Testnet calls. It runs on a GitHub-hosted runner under `pull_request`. Review changes to the workflow and reporting code themselves as part of code review.

The adapter supports the single-file [voting contract](../experiments/voting/src/lib.rs). It builds the partitioned feature twice from Git blobs in a fresh temporary project. The manifest, lockfile, native client and [test harness](../experiments/voting/tests/workload.rs) come from the base revision. The candidate contract runs as a Wasm guest. Missing source, changed dependencies, extra source modules or a build script require adapting the harness and fail this check.

Each run starts with empty application state, mocks authorization and casts 100 votes for candidate 7. The test verifies totals and duplicate rejection. Only the successful first votes count. The parser requires a matching ordered sequence of distinct voter keys and exactly one changed persistent Voter and Count key per vote. It compares full serialized ledger keys. Checked-in example workloads are used only for separate parser tests.

**Coverage is limited to state changes.** Reads, writes that preserve a value, setup, authorization nonces and rejected votes are outside the measurement. This cannot predict throughput. Four partitions mean four counter lookups for total instead of one. In the [saved Testnet simulations](capture.md) that query touched six read-only entries instead of three. The local vote check does not include that cost.

## Choose a policy

The default is **report only**. To enforce a ceiling, add a repository Actions variable named `COLLIDE_MAX_REGRESSION_PP` under Settings → Secrets and variables → Actions → Variables. Use `0` to fail on any increase or `5` to allow an increase of up to five percentage points. Values must be between 0 and 100 with at most four decimal places. Remove the variable for report-only mode. Configure a required status check separately if you want GitHub to block merges.

The conflict rate is conflicting pairs divided by all 4,950 unordered pairs. The policy uses the unrounded candidate rate minus the base rate, in percentage points. Equality passes. Inspect added and removed pairs even when the net change is zero. Invalid configuration, failed builds and incomplete or mismatched traces always fail.

## Reproduce locally

Use Node 24, Rust 1.99.1 with wasm32v1-none and Stellar CLI 30.1.0. Run from the root of a clone containing both commits. Replace the two refs below with the exact SHAs from the report to reproduce a particular PR.

```sh
npm ci
npm run build
npm run check:voting -- origin/master HEAD
COLLIDE_MAX_REGRESSION_PP=0 npm run check:voting -- origin/master HEAD
```

PowerShell users can set `$env:COLLIDE_MAX_REGRESSION_PP = '0'` before running the npm command. The report is written to `dist/voting-report.json`. Exit 0 means a complete report within policy or report-only mode. Exit 1 indicates a regression. Exit 2 indicates a failed comparison. Commit the contract change locally first because working tree edits are ignored.

To rehearse on a disposable local branch, change the partitioned SHARDS constant from 4 to 1 and commit. Compare HEAD~1 and HEAD with the zero threshold. The fixed workload moves from 1,200 to 4,950 conflicts (+75.7576 points), adding vote000 / vote001 among 3,750 new pairs. Restore 4 in a second commit and repeat against its parent to see the repair pass.

## Adapt to your contract

Replace the voting-specific build and trace parser with a harness for your contract. Fix the initial state, logical call IDs and actor order across revisions. Validate success and completeness before calling compareBatches. If you already have two sets of captured footprints, start with the [CLI](cli.md) instead. This workflow has no automatic adapter for other contracts.
