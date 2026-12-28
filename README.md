# COLLIDE

COLLIDE is a read-only profiler for Soroban developers investigating why several
contract calls request access to the same ledger entry. A shared key with at
least one writer indicates a potential conflict. It does not prove a value
changed or measure time lost.

**P3** provides a local web inspector, pure TypeScript engine, offline decoder
and live Testnet adapter. See [STATUS.md](STATUS.md) for evidence and the
[delivery phases](docs/04-phases.md) for planned MCP tools.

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
on the first failure. It also runs the compiled engine against the frozen
reference. Run `npm test` for the Vitest suite alone.

## Inspect a conflict in the browser

After installation run `npm run demo`, then open the
[recorded ledger](http://127.0.0.1:4173/?example=6470855). The build includes
the data, SDK and fonts. For development use `npm run dev`.

1. Choose a line marked **3**, or use **Table** to open a three-key pair.
   Expand the hashes and keys to compare the two write permissions.
2. Select **Balance** under **Contested keys** and choose **Exclude key**.
   Six pairs become three. Each surviving pair shares both Reserve entries.
   **Reset** restores all six.
3. Use **Import JSON** to choose a file or paste a batch from the
   [input examples](docs/03-interfaces.md). Invalid input leaves the previous
   report intact. **Reset example** returns to the bundled ledger.

## Inspect a recent Testnet ledger

In the demo, select **Use latest** to fill in the sequence or type one yourself.
Choose **Load ledger**. A successful lookup updates the URL to `/?ledger=NUMBER`.
The previous report keeps its original label during loading or errors.
**Reset example** returns to the offline recording. If a ledger has no eligible
calls, choose **Load previous ledger** to request one earlier sequence.

The local Vite server exposes same-origin GET routes at `/api/testnet/latest`
and `/api/testnet/ledgers/{sequence}`. Requests go only to Horizon Testnet.
Each page has a 10-second deadline and a 15 MiB limit. A full page requires an
empty continuation. Batches above 200 transactions or 5 MiB are rejected.
Static hosting alone supports the offline inspector only.

Run `npm run smoke:live` online to check one latest ledger, or
`npm run smoke:live -- 6481194` for a specific sequence. Append `--save`
to the sequence to create a reduced public replay in `fixtures/` without
overwriting an existing file. See the [live evidence](docs/evidence.md)
for the observed pair and independent verification steps.

### Browser checks

Run `npm run verify` and then `npm run smoke:web`. The smoke test uses Chrome
at its standard Windows installation path when present. Otherwise install the
test browser once with `npx playwright-core install --only-shell chromium`
before going offline. On Linux use `--with-deps` if system libraries are missing.
The test blocks requests outside its loopback preview. Add `-- --evidence` to
the smoke command to refresh [screenshots and the browser trace](docs/p2).
Run `npm run bench` for ten measurements of core analysis alone.

## Reproduce a conflict from the command line

Run `npm run check:fixture`. It builds the project, checks every sorted edge
and cause, and prints the three surviving pairs and one full permission trace.

1. Find records 35 and 30 (zero-based) in [ledger.json](fixtures/ledger.json).
   Their hashes start with `91291664` and `d032b638`.
2. [decodeBatch](src/stellar/decode.ts) decodes each `envelope_xdr` on Testnet,
   checks the outer hash, and reads `v1.tx.ext.sorobanData.resources.footprint`.
   Both `readWrite` arrays contain Reserve entries at positions 2 and 3 and
   Balance at position 4. Compare the full Base64 keys in the command output.
   The two Reserve entries have the same label and different serialized bytes.
3. [analyze](src/core/index.ts) counts this pair once with three causes.
   Four calls share Balance, but only three also share the two Reserve keys.
   Excluding Balance leaves all three pairs among those three calls. Analyzing
   the original calls again restores all six pairs.

For programmatic use, pass a JSON string or parsed object in either
[input format](docs/03-interfaces.md) to `decodeBatch`. Pass its `calls` to
`analyze` or `excludeKey(calls, fullKey)`. Imported metadata is unverified.
No requests or ledger changes occur.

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
