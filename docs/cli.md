# Check Soroban contention from a terminal

[Discover methods, generate calls and compare layouts](discovery.md)

Run [profile](preview.md#profile-your-own-testnet-contract) for a guided Testnet simulation. From a built checkout use `npm run --silent collide -- profile`.

Use this when you have two versions of a contract and want to know whether previously independent calls now share writable storage. The CLI reads workloads you supply. It does not infer storage access from a Git diff.

## Reproduce a finding offline

Use Node 24. Run the first two commands in a COLLIDE checkout with network access for installation. The CLI runs from this checkout. No global install is required.

```sh
npm ci
npm run build
npm run --silent collide -- analyze fixtures/captures/global-votes.json
npm run --silent collide -- compare fixtures/captures/global-votes.json fixtures/captures/partitioned-votes.json --json
npm run --silent collide -- check fixtures/captures/partitioned-votes.json fixtures/captures/global-votes.json --max-regression-pp 0
```

The first command after setup finds **Count (persistent)** in all six pairs of four simulated votes. The comparison removes all six, including vote0 and vote1. The last command deliberately reverses the files. It reports six added pairs and exits **1**. Swap them back for exit **0**.

These voters cover four different partitions. Others may share one. Also compare the total reads in [the capture results](capture.md). Partitioning takes the total query from three read-only keys to six. Potential contention describes declared ledger access. It cannot establish actual writes, latency or throughput.

## Run it from your own project

Suppose your voting project has two deployments on Testnet. In a POSIX shell, start in your project's root with COLLIDE checked out and built in a sibling directory named Collide. Use fresh paths because shell redirection replaces existing files.

```sh
cli=../Collide/scripts/collide.mjs
mkdir -p scenarios
cp ../Collide/examples/global-scenario.json scenarios/base.json
cp ../Collide/examples/partitioned-scenario.json scenarios/candidate.json
```

The supplied scenarios work as a demo while the example deployments are available. For your project, change contract addresses, sources, method and [typed arguments](capture.md) to match your own deployments. Never put secret keys in a scenario. Simulation sends the invocation to the public Testnet RPC.

1. Choose one fixed voter list and proposal. Generate an ID per logical action, such as `vote-7-alice-1`. Include an occurrence number for repeated actions. Use 1–64 ASCII letters, digits, underscores or hyphens. Avoid transaction hashes, deployment addresses and indexes from unordered results.
2. Reuse the same IDs, actors, input values, authorization assumptions and equivalent initial state. Keep the action order fixed. The CLI checks ID sets and origin labels. It cannot verify equivalent intent, state or the authenticity of imported data.
3. Capture each side. Each simulation runs independently and never commits state. Stop on any failure. Review the per-call ledgers for drift and keep sensitive captures out of Git.

```sh
node "$cli" capture --simulate scenarios/base.json > before.json &&
node "$cli" capture --simulate scenarios/candidate.json > after.json &&
node "$cli" analyze before.json &&
node "$cli" compare before.json after.json --json &&
node "$cli" check before.json after.json --max-regression-pp 0
```

On Windows use `node ..\Collide\scripts\collide.mjs` and run the commands individually in cmd.exe, checking each exit code. For an offline run, substitute `capture --recorded global` and `capture --recorded partitioned` to use the project's recorded Testnet ballots.

## Interpret the result

- **analyze** accepts a synthetic workload, a Testnet capture or a ledger file. JSON includes coverage and up to ten ranked hotspots. Use the complete key for identity. Labels may repeat.
- **compare** and **check** require matching unique IDs and the same origin on both sides (synthetic, simulation or recorded). Use capture with receipts to assign stable IDs to recorded invocations. Each input file is limited to 5 MiB and 200 calls or records.
- A conflicting pair shares at least one key with write access on either side. The conflict rate is the number of distinct conflicting pairs divided by all unordered pairs, `n × (n − 1) / 2`. JSON reports a fraction or null below two calls. `deltaPP` is the candidate rate minus the baseline rate in percentage points. A change from 20% to 25% is +5 points.
- **check** requires an explicit threshold from 0 to 100 with up to four decimal places. Equality passes. A flat rate can hide churn, so inspect added and removed counts, each with up to ten example pairs and a truncation flag.
- Add `--json` for a machine-readable report on stdout. Capture always emits JSON. Exit **0** means success, **1** means the increase exceeds policy (report on stdout), and **2** means a usage, input or runtime error (diagnostic on stderr). Checking a rate with fewer than two calls returns **2**.

For a second view, import the captures in the explorer or send the same JSON objects to [MCP](mcp.md) as baseline and candidate in compare_batches. Use inspect_pair on a changed pair to see why it changed. Run `npm run smoke:cli` after building to verify parity with the local MCP server.

For automatic checks on the voting contract, see [pull request checks](pr-checks.md).

## Catch hidden regressions

Run the [three-call starter](starter.md#catch-a-regression-with-a-flat-conflict-rate) or try this from a built checkout.

```sh
node scripts/start.mjs check examples/swap-before.json examples/swap-after.json --max-regression-pp 0 --max-added-pairs 0 --max-extra-reads 0 --max-extra-writes 0 --json
```

Both sides have one conflicting pair. The rate passes and all three optional checks fail by one. Each limit accepts a nonnegative integer of up to five digits once, after the required rate threshold. Equality passes. A missing optional limit leaves that metric unrestricted. With optional limits, inspect policy.ratePassed and policy.checks for individual outcomes.

| Optional flag | Applies to |
| --- | --- |
| --max-added-pairs | Distinct newly conflicting pairs across the workload, even if other pairs disappeared |
| --max-extra-reads | Largest positive increase in read-only entries on any one matched call |
| --max-extra-writes | Largest positive increase in writable entries on any one matched call |

Counts use normalized footprint entries. A shared key counts once per call and write access takes precedence. A read-only key becoming writable moves categories. Counts cannot measure bytes, fees, actual I/O or execution time.

CLI JSON and MCP compare_batches return impact.calls for every ID, sorted by added peers, writable change, read-only change, removed peers and finally ID. Each pair contributes to both endpoints. The terminal highlights up to five changed calls. The browser and offline report list all calls with changed peers or counts. Equal counts can hide key substitutions, so inspect retained pairs separately when storage identity matters.
