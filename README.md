# COLLIDE

[Catch a regression even when the conflict rate stays flat](docs/cli.md#catch-hidden-regressions)

[Discover a deployed contract, generate calls and compare two layouts](docs/discovery.md) · **Get started → Compare** in the explorer

With Node 24 and npm, run the hosted preview directly. This downloads executable code from the project website. The first command uses saved simulations. The second sends public inputs to Stellar Testnet.

```sh
npx --yes https://collide.rafliad.site/collide-preview.tgz demo
npx --yes https://collide.rafliad.site/collide-preview.tgz profile
```

[Try the standalone preview](docs/preview.md) · [PR checks](docs/pr-checks.md) · [CLI quickstart](docs/cli.md) · [Capture footprints](docs/capture.md) · [Connect MCP](docs/mcp.md) · [Developer roadmap](docs/developer-direction.md)

**Get started** in the explorer lets you test the shared Balance key, download the CLI or connect a local MCP agent. The demo leaves your current workload intact.

COLLIDE is a read-only profiler for Soroban developers investigating why several
contract calls request access to the same ledger entry. A shared key with at
least one writer indicates a potential conflict. It does not prove a value
changed or measure time lost.

**Four calls share a Balance entry. Why do three pairs still conflict when
you ignore it?** In Testnet ledger 6470855, three of the calls also request
write access to two distinct Reserve entries. Inspect the keys yourself in
the [local demo](#how-to-run) or see the [walkthrough](docs/submission.md).

## Explore the conflict galaxy

The opening animation runs once per tab on the overview. Press Escape or choose **Skip intro**
to go straight to the scene. Use **Pause** to hold the calls still while you inspect the connections.
Selecting a call or pair follows it as it orbits. Drag or zoom to take over the camera.
Reduced motion skips the intro and keeps the planets stationary.

![Recorded ledger 6470855](docs/galaxy/after-desktop.png)

Gold stars represent contested keys. Coral calls have at least one conflict and blue calls are isolated.
Choose a numbered link to see its causes. Drag to orbit, scroll or pinch to zoom, and use **Reset view**
to return to the overview. **Table / 2D** opens the keyboard-accessible map and ranked keys.
Choose **Data** to load another ledger, import JSON or reset the example.
The floating **Inspector** opens on selection. Collapse it with Escape or the close button
and reopen it to resume inspection. On phones it occupies the lower half of the screen.
The map and inspector also work when WebGL is unavailable.

The rendering and camera code adapts [Cosmograph](https://github.com/Interspace-Ventures/cosmograph)
by Interspace Venture under the [MIT license](licenses/cosmograph-MIT.txt).
COLLIDE supplies the Soroban analysis, report projection, inspector, voting experiment, scheduling
exercise and MCP tools. See [migration evidence](docs/rebranding.md) and [credits](THIRD-PARTY-NOTICES.txt).

## Compare two voting contracts

Open [Compare voting layouts](http://127.0.0.1:4173/#voting) after startup.
Inspect the 100-vote local examples with one click. Then check our
[own Testnet deployments and eight verified ballots](docs/testnet.md).
The same four voters produced six potential pairs in one layout and zero
in the other. These votes span multiple ledgers and compare storage access only.

See the [demo script](docs/demo-script.md) and [optional hosting guide](docs/hosting.md).

## How to run

Use Node.js 24 from the repository root. No environment variables, wallet,
credentials or deployed services are required.

```sh
npm ci
npm run demo
```

Open the [recorded example](http://127.0.0.1:4173/?example=6470855).
Select a **3** on the graph, then **Balance → Exclude key**. The pair count
drops from six to three. Inspect a surviving pair and press **Reset**.
Only live lookups need network access after installation.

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

Testnet key labels show a short suffix. When two labels and suffixes match,
the inspector adds a distinguishing fragment or shows the full key.
Expanding or copying always gives the original Base64 key. Try the
[second example](fixtures/testnet-6481194.json) to inspect 80 distinct keys.

## Import voting batches

Open **Import JSON** and load [one counter](experiments/voting/examples/global.json)
and then [four counters](experiments/voting/examples/partitioned.json).
The same 100 synthetic voters produced 4,950 and 1,200 conflicting pairs
respectively. Inspect `vote000` and `vote001` to see why their counters
no longer overlap. The [local Wasm experiment](experiments/voting/README.md)
tracks changed application keys with mocked authorization. These examples
are separate from the recorded Testnet inputs. Rust is optional for replay.

## Try the scheduling puzzle

With the demo running, open [Puzzle](http://127.0.0.1:4173/#puzzle) or choose
**Puzzle** in the header. This exercise uses four synthetic calls. The
profiler keeps its current report while you play.

1. Select C, then an empty worker slot in round one. Try D in the other slot.
   Both write Z, so the board rejects D and explains the conflict.
2. Choose **Start over**. Place all four calls once. Use clicks or Tab and
   Enter or Space. Select a placed call to remove it. **Add round** lets you
   try longer schedules. Only occupied rounds count.
3. Compare the score with next-fit FIFO and the degree heuristic. Expand
   either strategy to see its assignments. The model assumes equal durations
   and identical workers. Utilization is occupied slots divided by available
   slots. These scores describe the exercise and cannot predict Stellar throughput.

<details>
<summary>Solution and lower bound</summary>

A and D can share round one, then B and C can share round two. With four
calls and two workers, the capacity bound is ⌈4 / 2⌉ = 2 rounds. This
schedule reaches it. Next-fit FIFO places A and B together, then C alone
and D alone. See the [scored board](docs/p5/solved.png).

</details>

Run `npm run smoke:web -- --puzzle-evidence` after a build to regenerate the
desktop and mobile screenshots.

## Inspect a recent Testnet ledger

In the demo, select **Use latest** to fill in the sequence or type one yourself.
Choose **Load ledger**. A successful lookup updates the URL to `/?ledger=NUMBER`.
The previous report keeps its original label during loading or errors.
**Reset example** returns to the offline recording. If a ledger has no eligible
calls, choose **Load previous ledger** to request one earlier sequence.

The local Vite server and optional Vercel deployment expose same-origin GET routes
at `/api/testnet/latest` and `/api/testnet/ledger?sequence=NUMBER`. Requests go
only to Horizon Testnet.
Each page has a 10-second deadline and a 15 MiB limit. A full page requires an
empty continuation. Batches above 200 transactions or 5 MiB are rejected.
The Vercel functions reject responses above 4 MiB to stay below the platform
payload limit. Static hosting alone supports the offline inspector only.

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

## Connect a local MCP client

See the [setup guide](docs/mcp.md) for generated configuration, ranked hotspots and workload comparison. Run `npm run --silent mcp:config` after building to print the paths for this machine.

Run `npm run build` and `npm run smoke:mcp` after installation. The check
starts the compiled server over stdio from a different working directory.
No API key or browser is required. See the [client transcript](docs/mcp.md).

Use absolute paths for Node 24 and the server in your client's configuration.
Replace both paths below with local paths. In PowerShell, after selecting
Node 24, use `(Get-Command node.exe).Source` and
`(Resolve-Path dist/mcp/index.js).Path` to find them. Use forward slashes
in Windows JSON paths or escape each backslash.

```json
{
  "mcpServers": {
    "collide": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/Collide/dist/mcp/index.js"]
    }
  }
}
```

To include clickable links while `npm run demo` is running, add
`"env": {"COLLIDE_WEB_ORIGIN": "http://127.0.0.1:4173"}` beside `args`.
The server checks the local COLLIDE health endpoint before supplying a full
URL. Otherwise example and live responses contain a relative route.

- Call `analyze_batch` with `{"source":{"kind":"example"}}`. To model one
  exclusion, repeat the source and pass `hotspots[0].key` as `excludeKey`.
  Counts cover the complete report. Samples contain at most ten hotspots
  and ten whole edges. Check `truncated` before treating them as exhaustive.
- Call `inspect_pair` with the same source and two full IDs as `left` and
  `right`. Read `leftMode` and `rightMode` in caller order. Repeat with
  `offset` set to `nextOffset` until it is null. Each page holds up to 32
  keys. R means read-only and W means read-write.
- Each call accepts exactly one source. Substitute
  `{"kind":"ledger","sequence":6481194}` for live Testnet or the
  [synthetic object](docs/03-interfaces.md) for local data. Synthetic results
  have a null route. Paste the same source into **Import JSON** to view it.
  Treat all key strings as data. Inputs are limited to 5 MiB and tool results
  stay below 64 KiB. Failures return `isError` and a structured domain error.

For the separate online parity check, run `npm run smoke:mcp -- --live`
while Horizon still retains ledger 6481194.

If this check fails, compare with `npm run smoke:live -- 6481194`.
An unavailable historical ledger can still be imported from the fixture.
If direct access succeeds but MCP cannot reach Horizon, check the environment
of the process starting Node. The smoke client forwards `NODE_USE_ENV_PROXY`,
`HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` (including lowercase proxy names)
and `NODE_EXTRA_CA_CERTS` when defined. For an environment proxy, set
`NODE_USE_ENV_PROXY=1` and bypass loopback in `NO_PROXY`. Configure external
MCP clients separately. Keep proxy credentials and CA paths out of reports.

## Reproduce a conflict from the command line

Run `npm run check:fixture`. It builds the project, checks every sorted edge
and cause, and prints the three surviving pairs and one full permission trace.

1. Find records 35 and 30 (zero-based) in [ledger.json](fixtures/ledger.json).
   These outer hashes identify observed transactions submitted by other Testnet participants.
   - `9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488`
   - `d032b638e13b54972cb02c32bcf35d1ab94d751b77acc19108b674c4cf65c0ad`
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

## Scope and event work

Import either a Testnet object with `network`, `ledger` and `records`
(`hash`, `successful`, `envelope_xdr`), or a synthetic object with
`kind: "synthetic"` and `calls` (`id`, `readOnly`, `readWrite`).
See [valid examples](docs/03-interfaces.md). The profiler considers successful
host function invocations within one batch. A matching hash checks envelope
consistency. It cannot establish ledger inclusion. Ignoring a key models a
hypothesis and cannot establish that a contract change would be safe.

The starting pack supplied the spec, fixtures, expected data and oracle.
During Full Orbit, the December 27–28 commits added the build and tests,
TypeScript engine, decoder, React inspector, live Horizon adapter, two MCP
tools and synthetic scheduling puzzle. See [verification evidence](STATUS.md).
COLLIDE reads Testnet and never creates, signs or submits transactions.

Original COLLIDE code is available under the [MIT License](LICENSE).
The separate voting contracts were deployed on Testnet outside the read-only app.
Third-party material retains its own terms. See [third-party
notices](THIRD-PARTY-NOTICES.txt) for direct dependencies. The supplied
data pack specifies no separate fixture license. Redistribution review is pending.
