# COLLIDE

Find Soroban calls that compete for the same ledger entries. Two calls potentially conflict when they share a key and at least one requests write access. This measures footprint overlap. It cannot establish actual writes or throughput.

## Try it with Node 24 and npm

```sh
npx --yes {{spec}} demo
npx --yes {{spec}} init
```

The demo runs on saved Testnet simulations after installation. Four voters share a counter, giving six potential conflicts. Spreading these particular voters across four counters removes all six. Other voters can still overlap. Reading the total now requires six read-only entries instead of three.

The second command creates a new collide-starter folder with saved captures and editable scenarios. From its parent directory run

```sh
npx --yes {{spec}} analyze collide-starter/before.json
npx --yes {{spec}} compare collide-starter/before.json collide-starter/after.json --json
npx --yes {{spec}} check collide-starter/before.json collide-starter/after.json --max-regression-pp 0
```

Swap the two files to trigger the zero-point regression policy. Exit 0 indicates success, 1 a policy failure and 2 an input or runtime error.

## Install once

For frequent use, install the CLI globally and invoke the shorter command.

```sh
npm install --global {{spec}}
collide demo
collide profile
```

## Profile your contract

Pass a deployed Testnet address after profile for automatic method discovery and sample generation. Use discover with the same address to list methods only. Compare matching captures with compare before.json after.json --html report.html.


```sh
npx --yes {{spec}} profile
```

Use a deployed Testnet contract, a public account, a method name and typed arguments. Press Enter at the first prompt to try four sample votes. Inputs go to the public Stellar Testnet RPC for independent unsigned simulations. Never enter secrets. State may change between calls. No wallet or signing required.

Open collide-profile/capture.json in the explorer or pass it to analyze. Replay scenario.json with profile --contract and a fresh --out directory for a second deployment. Keep IDs, inputs and starting state comparable.

## Connect a local MCP agent

Add this entry to a client that supports stdio and mcpServers.

```json
{
  "mcpServers": {
    "collide": {
      "command": "npx",
      "args": ["--yes", "{{spec}}", "mcp"]
    }
  }
}
```

Ask the agent to compare the synthetic global and partitioned voting workloads and inspect vote000 and vote001. Expect 4,950 and 1,200 potentially conflicting pairs. Live ledger queries contact Horizon. See the [MCP tools](https://github.com/rafliad/Collide/blob/master/docs/mcp.md) and [capture formats](https://github.com/rafliad/Collide/blob/master/docs/capture.md).

MIT · [Source](https://github.com/rafliad/Collide)
