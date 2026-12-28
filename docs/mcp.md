# Local MCP client transcript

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
