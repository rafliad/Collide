# Voting workload · local Soroban experiment

Can changing one storage decision remove overlap between votes? The
[contract](src/lib.rs) records each voter's choice exactly once. It also
increments a persistent counter for that candidate. One build uses a single
counter. The other selects one of four counters by the last byte of the
voter's serialized address modulo four. Reading a total now needs four
counter lookups. Uneven voter distribution can reduce the benefit.

## Inspect without Rust

Start COLLIDE with `npm run demo` after `npm ci`. Choose **Import JSON**
and open each file below. Both are **synthetic** workloads from separate
local runs, with no Testnet activity. The 100 calls represent one comparison
batch per layout. No claim is made about which calls fit in one ledger.

| Input | Votes for candidate 7 | Writers per counter | Contested keys | Conflicting pairs |
|---|---:|---:|---:|---:|
| [Global](examples/global.json) | 100 | 100 | 1 | 4,950 |
| [Partitioned](examples/partitioned.json) | 100 | 25 | 4 | 1,200 |

Compare `vote000` and `vote001`. Their unique voter records differ.
Both increment `Count-7-0` in the global build. Their counters differ
in the partitioned build, where `vote000` and `vote004` still overlap.
Find the corresponding full Base64 LedgerKey in [keys.json](examples/keys.json).
In the partitioned report, excluding any one counter leaves 900 pairs
and isolates 25 votes. Reset restores all four groups.

## Rebuild the evidence

From the repository root, install Node 24 dependencies with `npm ci`.
For this optional experiment only, use [Rust with the wasm32v1-none target](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup)
and [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli).
The local run used Rust 1.99.1 and CLI 30.1.0. Keep Cargo's default target
directory. The first build needs access to the crates in Cargo.lock.

```sh
npm run build
node experiments/voting/run.mjs
```

The runner builds two Wasm files, then loads each in a fresh SDK test
environment. [The test](tests/workload.rs) generates the same 100 addresses,
checks voter authorization with mocked signatures, and compares ledger
snapshots before and after each successful vote. Registration, total queries
and 200 rejected attempts to vote again are outside the measured batch.
After all rejections the application state must still match. The test
checks the temporary authorization nonce count separately.

[The comparison](compare.mjs) analyzes the two changed application entries
per accepted vote using their full serialized keys. It checks the same voter
sequence, totals, group sizes, pairs and round-trip mapping of compact
import aliases. It compares the regenerated `global.json`, `partitioned.json`
and `keys.json` under `experiments/voting/target/` with the checked-in examples.

These are local state differences. They omit read-only entries and would
miss writes that preserve values. A real transaction footprint can include
other accesses. These results establish neither network throughput nor
latency. This single-election example omits production features such as
voter registration, election deadlines and storage lifetime management.
No account, key, funding, deployment or transaction submission is required.
