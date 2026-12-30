# Try COLLIDE with your own contract

Run `npx --yes ./collide-preview.tgz profile CONTRACT_ID` with a Testnet contract address for discovery and sample generation. See the [comparison walkthrough](https://github.com/rafliad/Collide/blob/master/docs/discovery.md).

From the directory containing the archive, compare the two saved Testnet simulations. Use Node 24 with npm.

```sh
npx --yes ./collide-preview.tgz analyze collide-starter/before.json
npx --yes ./collide-preview.tgz compare collide-starter/before.json collide-starter/after.json --json
npx --yes ./collide-preview.tgz check collide-starter/before.json collide-starter/after.json --max-regression-pp 0
```

Expect six conflicts removed. Swap the two paths in the last command for a failing check. A regression exits 1. Invalid input exits 2. These simulations use four voters selected to span the four counters.

## Profile your own Testnet contract

From the folder containing the preview archive, use Node 24 and run

```sh
npx --yes ./collide-preview.tgz profile
```

Enter your deployed contract address (C…), a public source account (G…), the method name and its argument types in order. For a voting method taking an address and a candidate number, type `address u32`. Then give sample values for each independent call. Press Enter at the source prompt on later calls to reuse the first source. Choose inputs that reflect different users or operations. Repeating identical inputs measures repeated contention on that same path.

Pressing Enter at the **first** prompt instead runs four illustrative votes on the bundled Testnet contract. This makes live RPC requests and depends on deployment availability. Use `demo` for an offline example.

Use only public test values. COLLIDE sends unsigned calls to the public Stellar Testnet RPC. No wallet or transaction submission is involved. Each simulation starts from network state independently. Check ledger numbers for drift. The wizard supports 2–200 calls of one method and up to 32 arguments per call. Use address, u32, i32, bool, symbol or string, or press Enter for no arguments. For complex ScVals and mixed methods use a [scenario file](https://github.com/rafliad/Collide/blob/master/docs/capture.md).

The new collide-profile folder contains reusable scenario.json, the explorer's capture.json and a report.json with potential conflict counts and up to ten ranked keys. Labels may repeat. Use the full key for identity. If simulation fails, the scenario remains for editing. Choose a fresh folder with --out for retries. Keep these files out of public repositories unless you intend to share the inputs.

To profile a second deployment, replace CANDIDATE_ID with its contract address. Passing a scenario starts simulation immediately. This preserves the original call IDs and arguments. Verify that both deployments have equivalent initial state and behavior.

```sh
npx --yes ./collide-preview.tgz profile collide-profile/scenario.json --contract CANDIDATE_ID --out candidate
npx --yes ./collide-preview.tgz compare collide-profile/capture.json candidate/capture.json
```

Use --json for a machine-readable report on stdout. Prompts and progress go to stderr. A failed profile exits 2.

## Capture a new comparison

Edit the scenario files. Use the public source account, deployed Testnet contract, method and typed arguments for each call. Match call IDs, actors, arguments and starting conditions across both versions and use at least two unique IDs. COLLIDE checks matching IDs, but only you can establish comparable scenarios. Use public test inputs only.

These commands send unsigned calls to the public Stellar Testnet RPC for simulation. No wallet or secret is required. Simulations run independently and may use different ledgers. Check the status after each command and stop on errors. Use new file names because redirection overwrites files. On Windows PowerShell 5 use cmd.exe for redirection.

```sh
npx --yes ./collide-preview.tgz capture --simulate collide-starter/before.scenario.json > baseline.json
npx --yes ./collide-preview.tgz capture --simulate collide-starter/after.scenario.json > candidate.json
npx --yes ./collide-preview.tgz compare baseline.json candidate.json
```

The bundled contracts may expire or become unavailable after Testnet resets. Saved simulations still work. See the [capture guide](https://github.com/rafliad/Collide/blob/master/docs/capture.md).

## MCP

For a stable local install, run the following from the directory containing the archive.

```sh
npm install --ignore-scripts --prefix ./collide-tools ./collide-preview.tgz
node ./collide-tools/node_modules/collide-soroban-preview/scripts/start.mjs mcp-config
```

Copy the printed server entry into your client's local stdio configuration. Keep the installation in place. Ask your agent to compare the global and partitioned voting examples and inspect vote000 and vote001. These are separate synthetic workloads of 100 votes. See the [MCP guide](https://github.com/rafliad/Collide/blob/master/docs/mcp.md).

## Catch a regression with a flat conflict rate

Use the synthetic files created by init. Alice conflicts with Bob before the change and Cara afterward. Each workload has one conflict among three pairs. Bob also gains a read-only entry and a writable entry while Alice loses one of each.

```sh
npx --yes ./collide-preview.tgz compare collide-starter/swap-before.json collide-starter/swap-after.json --html swap.html
npx --yes ./collide-preview.tgz check collide-starter/swap-before.json collide-starter/swap-after.json --max-regression-pp 0 --max-added-pairs 0 --max-extra-reads 0 --max-extra-writes 0
```

Open swap.html and expand Alice's row under **Call impact**. The second command intentionally exits 1. Remove the three optional limits and the rate check alone passes.
