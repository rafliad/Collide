# COLLIDE developer roadmap

Help a Soroban developer answer one question before merging a change. Which calls now contend for the same ledger entries, and why?

## First user journey

1. Choose Get started → MCP in the profiler. Generate a local client configuration and connect without a wallet.
2. Ask the agent to compare the bundled global and partitioned voting workloads. Follow one changed pair into the keys and permissions.
3. Repeat with two versions of the developer’s own workload. Keep the call IDs, arguments, scenario and starting conditions comparable.
4. Eventually run the same comparison in a pull request. A reviewer should be able to reproduce the result locally.

The explorer explains the data visually. The engine owns the numbers. Every interface must distinguish recorded Testnet data, live lookups and synthetic workloads. Potential conflict counts describe declared access. They cannot establish execution time, actual writes or throughput.

## Delivery phases

### P4.1 · Local MCP and onboarding — first PR

Expose setup in the app and README. Generate absolute local stdio settings. Keep analysis, key exclusion and pair inspection. Add ranked hotspot pagination, named voting examples and comparison of matched workloads. Show added and removed conflicts separately, including when the net count stays flat.

**Done when** the SDK client starts outside the repo, discovers the tools and reproduces 4,950 → 1,200 pairs with 100 matched IDs. A developer can inspect vote000 and vote001 in both layouts. Invalid inputs, mismatched IDs and oversized requests fail clearly. Keep responses under 64 KiB.

### P4.2 · Capture representative calls

Prototype read-only Testnet simulation for a supplied invocation and inspect which read-only and read-write entries the pinned SDK returns. Compare against a known recorded invocation. Record ledger context, parameters, authorization assumptions and failures. Separately investigate Rust test instrumentation. The existing voting harness observes application state differences and cannot establish every read.

**Done when** a second contract can produce a validated workload without hand-authoring key lists. Document missing information and refuse incomplete captures. If this fails, ship explicit workload import and record the limitation.

### P4.3 · CLI and developer docs

Share comparison logic with the local MCP. Add analyze, compare and check commands, JSON output and a worked example for an external project. Explain how to generate stable IDs and preserve the same scenario. Link the guide from the explorer. Verify any proposed package name and installation before advertising it.

**Done when** a clean checkout reproduces the same pair changes through CLI and MCP. Distinguish invalid input, policy failure and success with documented exit codes. Define conflict rate as conflicting pairs divided by all distinct call pairs, undefined for fewer than two calls.

### P4.4 · Pull request checks

Run a matched workload against base and candidate revisions with a fixed scenario. Start with a GitHub Actions job summary, a downloadable report and an opt-in threshold in percentage points. Run untrusted PR code without secrets or write permissions. Report the workload origin and coverage. Never label comparison of two checked-in examples as automatic analysis of a code change.

**Done when** a real change to the voting contract regenerates both inputs, a regression fails the configured check, a repair passes, and missing or mismatched inputs cannot produce a passing result. Document the extra reads that partitioning introduces.

### P4.5 · Standalone developer preview

Build a private npm archive containing the local CLI, stdio MCP server and offline examples. See the [preview guide](preview.md).

**Done when** an empty directory with Node 24 and npm can run the archive, reproduce the saved simulation comparison, create editable scenarios without overwriting files, test a regression and connect to all four MCP tools. Attach the tested archive to the Verify run.

### P4.6 · Guided Testnet profiling

Use [profile](preview.md#profile-your-own-testnet-contract) to collect typed calls and simulate them without writing JSON.

**Done when** the archive can guide a first run, save the capture and report, replay the same calls against a second deployment and compare both results without replacing prior files.

### P4.7 · Explorer onboarding

Open Get started for a recorded demo, standalone CLI download and local MCP setup.

**Done when** visitors can explore the Balance exclusion without replacing their workload, copy setup commands on mobile and desktop and download the same archive verified in CI.

### P4.8 · Distribution

Use the hosted archive for one-command access. [Prepare the npm release](release.md) with a controlled scope. Completion requires a verified public installation by registry name. Hosted access remains separate and needs a privacy model for submitted workloads, request limits and an explicit retention policy.

## Demo sequence

Show the recorded ledger’s six pairs, exclude Balance and inspect why three remain. Compare the synthetic 100-vote layouts and inspect a changed pair. Finish with the separate four-voter Testnet evidence in [testnet.md](testnet.md). The votes span multiple ledgers and the four voters were chosen to cover all partitions.

### P4.9–P4.12 · Contract discovery through visual comparison

Follow the [Testnet walkthrough](discovery.md). The four phases share one review and one installation.

- **P4.9** — Discover methods and named arguments by contract ID. Unsupported types must be marked and manual input preserved.
- **P4.10** — Vary a selected argument deterministically, keep other values fixed and allow review or saving before unsigned simulation.
- **P4.11** — Rank storage suggestions by measured conflicts, show what would remain if only one key were ignored and disclose consistency and read costs.
- **P4.12** — Compare two matched captures locally in the explorer or in an offline HTML report. Show additions and removals separately and reject mismatched calls.

### P4.13–P4.16 · Reviewing regressions hidden by a flat rate

Follow the [synthetic example](cli.md#catch-hidden-regressions).

- **P4.13** — Rank calls by newly conflicting peers. Verify totals against both endpoints of every changed pair, including changes beyond the ten-pair sample.
- **P4.14** — Compare normalized read-only and writable entry counts per call. Verify that one call's savings cannot mask another call's largest increase.
- **P4.15** — Allow optional CLI limits on new pairs and per-call entry increases. Check equality, malformed flags, policy failures and compatibility with rate-only checks.
- **P4.16** — Expand any changed call in the explorer or offline HTML to identify its new and lost peers. Reproduce an unchanged rate with a new conflicting pair using the packaged starter.
