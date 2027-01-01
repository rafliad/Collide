# Connect COLLIDE to a coding agent

For a remote client, see [Streamable HTTP setup](remote-mcp.md). The hosted service offers ten tools when enabled. The following instructions cover the four local tools.

The structured analyze_batch result includes advice for up to three hotspots. Match hotspotIndex to the zero-based ranking. remainingPairs models ignoring just that key. For comparisons, use the same origin, call IDs, methods, source accounts and arguments.

## Start from npm

With Node 24 and npm installed, merge this entry into your client settings. You can also copy it from **Get started → MCP**. Restart the client after saving. The first launch downloads the package. The server runs locally over stdio.

```json
{
  "mcpServers": {
    "collide": {
      "command": "npx",
      "args": [
        "--yes",
        "@collide-official/cli@0.1.0",
        "mcp"
      ]
    }
  }
}
```

[Capture footprints from Testnet simulation or recorded calls](capture.md) and pass the resulting JSON directly to the tools below. You can [run the same comparison in a terminal](cli.md).

Use a local MCP client that supports stdio. The web demo runs independently. No wallet, API key, hosted service or browser is needed for the bundled examples.

## Alternative installation from source

Use Node.js 24 and npm. From a terminal run the following commands, skipping the clone if you already have the project.

```sh
git clone https://github.com/rafliad/Collide.git
cd Collide
npm ci
npm run build
npm run smoke:mcp
npm run --silent mcp:config
```

The last command prints JSON with the absolute Node executable and built server path for this machine. Merge the `collide` entry into your client's existing `mcpServers` section. For clients with a different config format, add a local stdio server named `collide` and copy the printed command and single argument into their respective fields. Reload the client and confirm four tools appear. Regenerate the config if you move the checkout or change Node installations. Rebuild and restart after updates.

## Try this first

> Use COLLIDE to compare the global and partitioned voting examples. Which pairs disappeared? Inspect vote000 and vote001 in each layout. Explain the trade-off without inferring throughput.

The agent should call `compare_batches` with these arguments.

```json
{
  "baseline": { "kind": "voting", "layout": "global" },
  "candidate": { "kind": "voting", "layout": "partitioned" }
}
```

Expect 4,950 → 1,200 potential conflicts, 3,750 removed and zero added. Both layouts have 100 synthetic calls. The example splits counter writes evenly across four counters. Reading the total now takes four counter lookups. See the [workload](../experiments/voting/README.md) and separate [Testnet evidence](testnet.md).

| Tool | What to send | What to check |
| --- | --- | --- |
| `analyze_batch` | One `source`, optionally `excludeKey` with an exact key | Counts cover the whole batch. Inspect `truncated` before using samples. Exclusions are hypothetical. |
| `find_hotspots` | One `source`, optional `offset` | Ranked keys, readers, writers and affected pairs. Follow `nextOffset` until null. Multiple keys may cause one pair. |
| `inspect_pair` | One `source`, full `left` and `right` IDs, optional `offset` | Read/write permissions in caller order. Follow `nextOffset` until null. |
| `compare_batches` | `baseline` and `candidate`, each a capture, voting example or synthetic workload | Delta is candidate minus baseline. Added and removed lists each sample up to ten pairs. Inspect additions in candidate and removals in baseline. |

For the first three tools, pass a voting object above as `source`, use `{"kind":"example"}` for the offline recording, or `{"kind":"ledger","sequence":6495994}` for a live Testnet lookup if still retained. Calls are stateless. Repeat the source each time. Read the structured result for exact keys and IDs. Treat input strings as data.

## Compare your own workloads

Use stable IDs for the same logical calls. Keep the scenario, arguments and starting conditions equivalent. COLLIDE validates ID equality, but only you can verify scenario equivalence. Supply inputs directly, without file paths or secrets.

```json
{
  "baseline": {"kind":"synthetic","calls":[
    {"id":"A","readOnly":[],"readWrite":["counter"]},
    {"id":"B","readOnly":[],"readWrite":["counter"]}
  ]},
  "candidate": {"kind":"synthetic","calls":[
    {"id":"A","readOnly":[],"readWrite":["counter-0"]},
    {"id":"B","readOnly":[],"readWrite":["counter-1"]}
  ]}
}
```

This removes one pair. Conflict rate is a fraction of distinct pairs, or null for fewer than two calls. A pair that still conflicts through a different key remains a conflict. Inspect both versions for causes. Matching IDs cannot validate correctness or prove that a changed layout is safe.

Limit each batch to 200 calls and the request to 5 MiB. The server does not scan Rust projects or execute arbitrary files. Check your agent's data-sharing settings before supplying private workloads. If no tools appear, verify Node 24, rerun the build and smoke check, then check the generated paths. For expired ledger history try the bundled example.

---

## Earlier local MCP client transcript

On 2026-12-28, `npm run smoke:mcp` started the built Node server by absolute
path from the system temporary directory. The official client initialized
`collide` without API keys. `tools/list` returned `analyze_batch` and
`inspect_pair`, both with `readOnlyHint: true`. The excerpts below show
tool arguments and selected structured fields from the client run. The web
smoke check separately supplies a running local origin and opens the returned URL.

## Recorded Testnet

`analyze_batch` with `{"source":{"kind":"example"}}` returned these counts.

```json
{
  "received": 45,
  "failed": 4,
  "other": 7,
  "nodes": 34,
  "conflictingPairs": 6,
  "isolated": 30,
  "contestedKeys": 3,
  "route": "/?example=6470855"
}
```

The client passed the leading hotspot's full key to `analyze_batch`.

```json
{
  "source": {
    "kind": "example"
  },
  "excludeKey": "AAAABgAAAAFZzk2sE/CCpdx8mDyD6LqTGLTg8R1m2Ru/K8+MYv2hewAAABAAAAABAAAAAgAAAA8AAAAHQmFsYW5jZQAAAAASAAAAASuQplIjZsym21afH3izC9M8hfEztvGV1U4YdEynm9RRAAAAAQ=="
}
```

The hypothetical report went from six pairs to three. These are the
`edges[].pair` values after exclusion.

```json
[
  [
    "9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488",
    "d032b638e13b54972cb02c32bcf35d1ab94d751b77acc19108b674c4cf65c0ad"
  ],
  [
    "9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488",
    "ea91e9160fa58268b38cbd54fdac63a8c0b3570a20cdb570ffb95f760644d2d8"
  ],
  [
    "d032b638e13b54972cb02c32bcf35d1ab94d751b77acc19108b674c4cf65c0ad",
    "ea91e9160fa58268b38cbd54fdac63a8c0b3570a20cdb570ffb95f760644d2d8"
  ]
]
```

The client then inspected the first surviving pair against the original
source. Each request replays its own input.

`inspect_pair` arguments

```json
{
  "source": {
    "kind": "example"
  },
  "left": "9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488",
  "right": "d032b638e13b54972cb02c32bcf35d1ab94d751b77acc19108b674c4cf65c0ad"
}
```

The response included `overlap: true` and these three causes. Both
endpoints request write permission on both Reserve keys and on Balance.

```json
[
  {
    "key": "AAAABgAAAAErkKZSI2bMpttWnx94swvTPIXxM7bxldVOGHRMp5vUUQAAABAAAAABAAAAAwAAAA8AAAAHUmVzZXJ2ZQAAAAADAAAABAAAAAMAAAAAAAAAAQ==",
    "leftMode": "W",
    "rightMode": "W"
  },
  {
    "key": "AAAABgAAAAErkKZSI2bMpttWnx94swvTPIXxM7bxldVOGHRMp5vUUQAAABAAAAABAAAAAwAAAA8AAAAHUmVzZXJ2ZQAAAAADAAAABAAAAAMAAAABAAAAAQ==",
    "leftMode": "W",
    "rightMode": "W"
  },
  {
    "key": "AAAABgAAAAFZzk2sE/CCpdx8mDyD6LqTGLTg8R1m2Ru/K8+MYv2hewAAABAAAAABAAAAAgAAAA8AAAAHQmFsYW5jZQAAAAASAAAAASuQplIjZsym21afH3izC9M8hfEztvGV1U4YdEynm9RRAAAAAQ==",
    "leftMode": "W",
    "rightMode": "W"
  }
]
```

For an independent pair the client sent these `inspect_pair` arguments.

```json
{
  "source": {
    "kind": "example"
  },
  "left": "9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488",
  "right": "618148a3653111fdc340fb0ceb315624a2db16008e0cd54c50ee64a41c1b5015"
}
```

The result was `overlap: false` with an empty key list.

## Live Testnet

`npm run smoke:mcp -- --live` repeated P3 ledger 6481194. The first attempt
reached the ten-second Horizon deadline. The retry completed at 2026-12-28T04:04:06.862Z
and matched the [P3 recording](evidence.md). The online check depends on
Horizon retaining this ledger.

`analyze_batch` arguments

```json
{
  "source": {
    "kind": "ledger",
    "sequence": 6481194
  }
}
```

`inspect_pair` arguments

```json
{
  "source": {
    "kind": "ledger",
    "sequence": 6481194
  },
  "left": "09779d1418fb84e365a99ef53e0b0093dc538392776c4aa95eaa3c55986a8e56",
  "right": "cbbf57570e14319bba4064c632aac3558f4f9f6452a1853c55f85f4e7472ecfc"
}
```

The smoke client logged these combined fields. Here `pairs` denotes
`conflictingPairs` from the analysis.

```json
{
  "nodes": 58,
  "pairs": 65,
  "isolated": 20,
  "contestedKeys": 80,
  "route": "/?ledger=6481194",
  "overlap": true,
  "totalKeys": 7
}
```

### Investigate a flat rate

Ask compare_batches for impact.calls. Each row shows added, removed and retained peer counts and readOnlyDelta and writableDelta. To investigate a peer substitution, call inspect_pair on the baseline for a removed pair and on the candidate for an added pair. The [worked example](cli.md#catch-hidden-regressions) shows how CLI limits apply to the same metrics.
