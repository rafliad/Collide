# Try COLLIDE with your own contract

From the directory containing the archive, compare the two saved Testnet simulations. Use Node 24 with npm.

```sh
npx --yes ./collide-preview.tgz analyze collide-starter/before.json
npx --yes ./collide-preview.tgz compare collide-starter/before.json collide-starter/after.json --json
npx --yes ./collide-preview.tgz check collide-starter/before.json collide-starter/after.json --max-regression-pp 0
```

Expect six conflicts removed. Swap the two paths in the last command for a failing check. A regression exits 1. Invalid input exits 2. These simulations use four voters selected to span the four counters.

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
