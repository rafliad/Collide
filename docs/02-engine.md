# 02   Architecture, ERD and algorithm

## Deployment and boundaries

Use a single npm project for speed. Put pure types and algorithms in src/core, XDR and network adapters in src/stellar, browser components in src/web and the local executable in src/mcp. Compile shared TypeScript for Node and bundle it for Vite. No ambient network, time or randomness in core.

```mermaid
flowchart TD
    A[Recorded fixture] --> D[Decode and filter]
    B[Testnet ledger] --> D
    C[Imported batch] --> D
    D --> E[Normalized calls]
    E --> F[Conflict analysis]
    F --> G[Browser inspector]
    F --> H[Local MCP]
    F --> I[Optional puzzle]
```

Keep fetched data in memory. A local Node HTTP route can proxy Testnet as described in 03. Use the same adapter in MCP. The browser demo must work from the bundled fixture without outbound connectivity. Keep the independent oracle in checks/ out of runtime code.

## Logical ERD

This is an in-memory model. Collections are scoped to one report. No relational DB or migrations. Composite keys below prevent repeated accesses and double-counted edges.

```mermaid
erDiagram
    BATCH ||--o{ CALL : includes
    BATCH ||--o{ LEDGER_KEY : indexes
    CALL ||--o{ ACCESS : declares
    LEDGER_KEY ||--o{ ACCESS : referenced_by
    CALL ||--o{ EDGE : left_endpoint
    CALL ||--o{ EDGE : right_endpoint
    EDGE ||--|{ REASON : explained_by
    LEDGER_KEY ||--o{ REASON : causes
    BATCH ||--o{ SCHEDULE : compares
    SCHEDULE ||--o{ SLOT : contains
    CALL ||--o{ SLOT : assigned_to
    BATCH {
      string id PK
      string origin
      int ledger
      int received
      int excluded
    }
    CALL {
      string id PK
      string batch_id FK
      int ordinal
    }
    LEDGER_KEY {
      string id PK
      string batch_id FK
      string label
      string kind
    }
    ACCESS {
      string call_id FK
      string key_id FK
      string mode
    }
    EDGE {
      string id PK
      string left_id FK
      string right_id FK
    }
    REASON {
      string edge_id FK
      string key_id FK
    }
    SCHEDULE {
      string id PK
      string batch_id FK
      int workers
      string strategy
    }
    SLOT {
      string schedule_id FK
      string call_id FK
      int round
      int worker
    }
```

- A report namespaces its call and key IDs. A real call uses the outer transaction hash. A synthetic call uses its stable test ID. Preserve input ordinal for FIFO.
- Unique ACCESS is (call, key). W means read-write permission and subsumes R. EDGE is an ordered tuple of two different IDs sorted in ascending ASCII order. Encode with JSON.stringify([left,right]) if a string map key is needed.
- Unique REASON is (edge, key). Reconstruct each endpoint mode from ACCESS. An edge with two causes contributes once to total pairs and once to each key's affected count.
- SLOT is unique on (schedule, call) and (schedule, round, worker). Require all calls before scoring. No slots in a core-only build.

## Public core contract

```ts
type Call = { id: string, readOnly: string[], readWrite: string[] }
type Edge = { pair: [string,string], keys: string[] }
type KeyStat = { key: string, readers: number, writers: number,
  affectedPairs: number, exclusivePairs: number }
type Report = {
  nodes: number, conflictingPairs: number, isolated: number,
  contestedKeys: number, edges: Edge[], hotspots: KeyStat[]
}
declare function analyze(calls: readonly Call[]): Report
declare function excludeKey(calls: readonly Call[], key: string): Report
```

Store labels outside the core. Sort edges lexicographically by left then right, causes by key and contested hotspots by decreasing affectedPairs then ascending full key. Use ASCII code-unit comparisons, not locale collation. Include only contested keys in hotspots. No clock or random ID in the result. See fixtures/expected.json for the exact subset to compare after projecting out hotspots.

## Detection procedure

1. Validate unique IDs and caps. Within a call deduplicate keys. Remove any R also present in W. Do not mutate inputs.
2. Invert access into full key → sets of readers and writers. Shared reads create no edge.
3. For each key, enumerate unordered pairs of distinct writers and the Cartesian product of writers with readers. For every pair add the full key to that canonical pair's reason set. Never add self-pairs.
4. Compute the isolated count from nodes with zero incident edges. Compute exclusivePairs by counting edges whose reason set has size one. Compare it against the actual edge reduction after exclusion.
5. For a what-if, remove one named key from both access lists in a copy and run the same analyzer. Never discard an entire pair if another key explains it. Unknown IDs produce an error.

Let n be the number of calls, A the total unique accesses and w and r the per-key writer and reader counts. A key contributes w(w−1)/2 + wr pair reasons. With hash maps, construction takes expected O(A + total reasons) plus sorting. Memory grows with reasons, even when all keys explain the same pair. Pre-sum the formula before allocating edges. Limit to 200 calls, 256 keys per call, 10,000 total raw accesses and 100,000 reasons. Fail clearly when exceeded. Never silently sample.

**Metric checks.** For n=0 all counts are 0. For one call, isolated=1. Total pairs cannot exceed n(n−1)/2. Density, if shown, divides by this bound and reads N/A when n<2. A large isolated count does not equal a maximum independent set. A full graph of n writers has n(n−1)/2 edges.

## Scheduling exercise (optional)

Abstract equal-duration rounds with 1–8 identical workers and at most 32 calls. Any two incident nodes cannot occupy one round. Preserve all nodes exactly once. Use next-fit FIFO as a baseline. Walk input order, opening a new round when full or incompatible, without returning to a previous round. For a better heuristic, process descending degree, tie-break by ID and place each call in the earliest legal round with capacity. Display both scores even if the heuristic loses.

For A:X B:Y C:XZ D:YZ, two workers, FIFO produces AB / C / D. AD / BC takes two rounds. The lower bound ceil(4/2)=2 proves that particular solution optimal. No general optimality claim. Show utilization as n/(rounds × workers). Real Stellar execution involves stages, clusters, ordering, resource budgets and other limitations. No conversion into TPS, seconds, fees saved or real speedup.
