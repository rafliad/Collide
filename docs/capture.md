# Capture Soroban storage footprints

Start with the contract calls you want to compare. COLLIDE extracts the keys from Testnet simulation results or successful recorded invocations. You never need to guess a storage key. No signing, wallet or transaction submission is involved.

## Try the recorded demonstration offline

Open **Import JSON** in the profiler and choose [global-votes.json](../fixtures/captures/global-votes.json), then [partitioned-votes.json](../fixtures/captures/partitioned-votes.json). These files contain saved **simulation** results. Inspect vote0 and vote1. The first layout shares the Count key. In the second, these calls use different counters.

For MCP, pass either JSON object as the source to analyze_batch, find_hotspots or inspect_pair. For compare_batches, pass the first object as baseline and the second as candidate. Give the client the file contents, never a server-side path. See [local MCP setup](mcp.md).

## Simulate your own invocations

Use Node 24. From the repository root run the following in a shell that redirects stdout as UTF-8. On Windows PowerShell 5 use cmd.exe for redirection.

```sh
npm ci
npm run build
npm run --silent capture -- --simulate examples/global-scenario.json > before.json
npm run --silent capture -- --simulate examples/partitioned-scenario.json > after.json
```

Check the exit status before importing. Use fresh output paths because shell redirection overwrites files even when a command fails. Keep captures containing private inputs out of Git.

Copy [the single-call scenario](../examples/testnet-total.json) to get started with another contract. Set network to testnet. Each entry in calls needs a stable id, deployed contract address, public source account, method and ordered argsXdr. Use an empty array for a function without arguments. Encode each argument as a Base64 ScVal with the Stellar SDK. For example, this prints the u32 argument for total(7).

```sh
node --input-type=module -e "import {nativeToScVal} from '@stellar/stellar-sdk/base'; console.log(nativeToScVal(7,{type:'u32'}).toXDR('base64'))"
```

Use the same logical IDs and equivalent arguments in each workload. The comparator checks ID equality. It cannot establish equivalent contract semantics or starting state.

**What leaves your machine?** Only --simulate sends unsigned invocations containing the supplied addresses, methods and arguments to the fixed public Stellar Testnet RPC. Never supply secrets. Calls run independently against current state, with placeholder sequence and default authorization recording. No signatures are checked by COLLIDE. An invocation can return a business-level failure value even when simulation succeeds. Verify your expected behavior in contract tests. No simulated write persists into the next call.

## Import recorded transactions

```sh
npm run --silent capture -- --recorded global > recorded-global.json
npm run --silent capture -- --recorded partitioned > recorded-partitioned.json
npm run --silent capture -- --receipts my-receipts.json > my-capture.json
```

The two presets read [our eight ballots](testnet.md) offline and match voters by account. For your own receipts supply a JSON array. Each entry contains id, ledger, hash, successful and envelope_xdr. Use unique IDs and hashes, an integer ledger, a lowercase Testnet transaction hash, boolean true and a canonical Base64 single-invocation V1 envelope. Fee bumps are outside this adapter. Recomputing a hash verifies consistency only. Imported provenance remains unverified.

## Evidence and limits

| Call or workload | Global counter | Four counters |
|---|---:|---:|
| Simulated total(7), ledger 6511659 | 3 read-only keys | 6 read-only keys |
| Four independent vote simulations, ledger 6511662 | 6 potential conflict pairs | 0 potential conflict pairs |

The [global](../fixtures/captures/global-live.json) and [partitioned](../fixtures/captures/partitioned-live.json) total captures each have zero writable keys. The voting scenarios use four illustrative address arguments chosen to cover distinct partitions. Other distributions can collide. These figures describe footprint overlap and read counts. No throughput measurements were taken.

The output records origin, per-call ledger and invocation parameters plus full transactionData XDR. The decoder preserves the exact serialized key identity. Check the ledger values because sequential RPC calls may observe different state. Live examples depend on deployment availability and Testnet resets. Full comparison requires both inputs to fit the MCP request limit.

Inputs and captures are limited to 5 MiB, 200 calls, 32 arguments per call and the engine's existing access limits. Each request has a ten-second timeout. Invalid inputs, RPC errors, explicit separate restoration requirements or malformed transaction data fail the command without emitting a partial workload. Inspect the named call and retry after correcting the scenario. The adapter uses [Stellar simulateTransaction](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction).
