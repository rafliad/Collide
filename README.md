# COLLIDE

COLLIDE is a read-only profiler for Soroban developers investigating why several
contract calls request access to the same ledger entry. A shared key with at
least one writer indicates a potential conflict. It does not prove a value
changed or measure time lost.

**P0** provides a reproducible build and offline fixture checks. The analysis
engine, web inspector, live Testnet adapter and local MCP tools are planned in
the [delivery phases](docs/04-phases.md). See [STATUS.md](STATUS.md) for evidence.

## Verify a fresh checkout

Use Node.js 24 with npm. [`.nvmrc`](.nvmrc) pins the version used by CI.
With a compatible version manager, run `nvm install` and `nvm use` from the
repository root. The [official Node distribution](https://nodejs.org/dist/v24.24.0/)
also includes npm. All other tools come from the lockfile.

For a portable Windows setup, extract the Windows x64 ZIP into the ignored
`.tools` directory. Select it for the current PowerShell session with

```powershell
$env:Path = "$PWD\.tools\node-v24.24.0-win-x64;$env:Path"
```

From the repository root, run

```sh
node --version
npm ci
npm run verify
```

Use `npm.cmd` in PowerShell if script execution is restricted. Only the install
needs network access. Verification runs the independent oracle, strict
TypeScript checks, Oxlint, Vitest and a TypeScript build into `dist/`. It stops
on the first failure. Run `npm test` for the sanity tests alone.

## Inspect the reference data

Run `node checks/oracle.cjs --print` to see the sorted pairs and their complete
ledger keys. The recorded example has 34 eligible calls, 6 conflicting pairs,
30 isolated calls and 3 contested keys. The [manual walkthrough](docs/05-verification.md#walk-one-pair-by-hand)
explains why ignoring one shared Balance key leaves three pairs.

- [Recorded Testnet data](fixtures/ledger.json) contains 45 transaction
  envelopes, hashes and status flags from [Horizon ledger 6470855](https://horizon-testnet.stellar.org/ledgers/6470855/transactions?limit=200&include_failed=true),
  closed 2026-12-27 at 13:25:35 UTC. Other network participants submitted
  these transactions. The source URL is metadata. Verification reads the local copy.
- [Expected results](fixtures/expected.json) are the frozen reference for the
  recorded input. [Eight synthetic cases](fixtures/cases.json) cover small
  workloads separately. The [oracle](checks/oracle.cjs) is for verification only.
  Review changes to the fixtures and their provenance independently.
- The supplied data pack specifies no separate fixture license. The project
  license and any redistribution notices await owner review before release.
