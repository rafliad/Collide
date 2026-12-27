# 05   Verification and later GitHub review

## Frozen reference

The source was the [public Testnet ledger endpoint](https://horizon-testnet.stellar.org/ledgers/6470855/transactions?limit=200&include_failed=true). Ledger 6470855 closed 2026-12-27 13:25:35 UTC. fixtures/ledger.json retains the 45 public transaction envelopes, flags and hashes in source order. It omits unrelated API metadata. Testnet history may expire or reset. Do not depend on refetching this ledger. These are historical examples from other network participants.

Run node checks/oracle.cjs with @stellar/stellar-sdk 17.5.0 installed. Its --print option emits the projected golden output for inspection. Never regenerate golden data merely to satisfy a failing test. Require independent review of a fixture change and its provenance.

Each synthetic entry in fixtures/cases.json represents [id, readOnly, readWrite]. Its expected tuple is [conflictingPairs, isolated, contestedKeys]. The oracle checks these counts and the complete real edge projection. The application must test its own logic against those expectations. The oracle is a verification aid, not an implementation of network validation or scheduling.

### Walk one pair by hand

Use the following two outer hashes from the fixture:

- 9129166465d75f992fd55f942d25f8e7ab0c03b2064ede0a5316771d9f1a2488
- cbb05d45bce6d41f3001a462d0717c35be96e78abf34cfc3c8138820f191b9c9

Find each record, decode envelope_xdr with the Testnet passphrase, unwrap any fee bump and list full keys from the read-write footprint. The shared Balance entry includes address CAVZBJSSENTMZJW3K2PR66FTBPJTZBPRGO3PDFOVJYMHITFHTPKFCKYP. Compare the complete serialized ledger key. Four calls request write access to this entry. There are six pairs among them. Three pairs have additional causes, so excluding this key removes only three edges. That is the central demo. This exercise cannot tell you whether those balance updates can safely be redesigned.

## Test matrix

| Check | Input or action | Expected |
|---|---|---|
| Shared permission | R/R, R/W, W/R, W/W | no edge, edge, edge, edge |
| Multi-cause | a reads x and writes y, b writes x and reads y | 1 pair with 2 reasons, excluding x leaves 1 |
| Domain separation | different contract or durability with same apparent name | distinct keys |
| Graph invariants | reverse input, repeat key, repeat analyze | identical sorted graph, input untouched |
| Global counter | 100 calls write own unique key plus counter | 4,950 edges, 0 isolates, 1 hotspot |
| Partitioning | replace counter by group i mod 4 | 1,200 edges, 4 hotspots, 25 writers each |
| Resource boundary | 200 writers sharing 6 keys | reject 119,400 reasons before allocation |
| Input integrity | wrong outer hash, broken XDR, repeated ID | explicit error with index |
| Scope | two batches containing same source ID | no cross-ledger edge |
| Rendering | graph too dense, very long label, markup in synthetic key | full counts, bounded view, escaped text |
| Network | local fixture with network unavailable | success, origin remains recorded |
| MCP | request two sources in succession | no mixed reports, valid structured output |

## Reviewer checklist

**Block release** for incorrect or missing edges, internally inconsistent counts, silently filtered data, secrets, signing or submission paths, arbitrary HTTP destinations, broken clean setup, an unverified live claim or fabricated performance figures.

**Request changes** for missing accessibility alternatives, unbounded graph rendering, duplicated analysis implementations, undocumented metric changes, missing test evidence or losing the source label during errors. Cosmetic preferences can wait.

For each PR report findings in severity order with file, line, observed behavior, minimal reproduction, expected behavior and missing test. Re-run the assigned phase gates at the submitted SHA. Distinguish commands actually executed from an inspection-only review.

## 60-second demo script

- **0–10 s.** “Which storage entry makes these four calls overlap?” Load the recorded Testnet example. Point to the six connections.
- **10–25 s.** Inspect a pair. Show the actual Balance key and both write permissions.
- **25–40 s.** “Will all six disappear if we ignore that key?” Toggle it. Three remain. Inspect an additional cause and reset.
- **40–50 s.** Ask a connected local client to reproduce the finding with analyze_batch. Show matching counts.
- **50–60 s.** Open a recent ledger, show provenance and one verifiable hash. If offline, explicitly use the saved replay instead. End with the distinction between possible contention and measured latency.

## Primary references

- [Full Orbit submission and judging](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) and [Rise In listing](https://www.risein.com/programs/stellar-hacks-full-orbit). Recheck current rules before submission.
- [Footprints and parallel contention](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/persisting-data#footprints-and-parallel-contention) and [CAP-0063](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0063.md) for scope and execution semantics.
- [Simulation footprints](https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/transaction-simulation#footprint) for access modes and scope across nested invocations.
- [Horizon ledger transactions](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-a-ledgers-transactions) and [RPC getTransactions](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransactions). The latter is a possible future adapter with different fields and pagination.
- [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk). Use a client/server pair with compatible protocol negotiation.
