# Project-owned Stellar Testnet evidence

On December 29, 2026 the team deployed both [voting variants](../experiments/voting/src/lib.rs) on Stellar Testnet. One disposable account funded four distinct voter accounts with test tokens. The same four accounts each voted once for candidate 7 on both deployments. Both total queries returned 4 at ledger 6495996. No account secrets or signing functionality are needed to review the experiment.

## Verify

```sh
npm ci
npm run build
node scripts/check-votes.mjs
node scripts/check-votes.mjs --live
```

The first command after build checks the [recorded envelopes](../experiments/voting/testnet.json) offline. It recomputes the transaction hashes, checks the contract, method, candidate and voter, and compares the same four distinct voters. The second checks the status and hashes of the uploads, deployments and votes through Horizon, plus the ledger and envelope of each vote. If Testnet resets or prunes history the online check may fail. Offline envelope consistency alone cannot prove network inclusion.

## What the numbers mean

| Layout | Votes | Shared writable keys | Potential pairs |
|---|---:|---:|---:|
| Global | 4 | 1 | 6 |
| Partitioned | 4 | 0 | 0 |

The accounts were chosen to cover all four partitions. A random set can collide. Calls occurred in different ledgers. The verifier decodes each in its original ledger and compares the footprints as a hypothetical batch per contract. It does not measure throughput, execution time or actual concurrent scheduling. The separate 100-vote [local experiment](../experiments/voting/README.md) uses mocked authorization and application state differences.

## Deployment records

### Global

`CBNS4PUG5R55D5BF4QYHRTWEPUNYGE5WJESNFSLEODLTMOKICZUS7ESE`

- Upload [c8599ba56ab235176af5dc4ab470b7691266d7ec42637eeb85d7a5f6ced5e7fd](https://horizon-testnet.stellar.org/transactions/c8599ba56ab235176af5dc4ab470b7691266d7ec42637eeb85d7a5f6ced5e7fd)
- Deploy [ad1e63c8fae1aa2dfb805c0248288fff6ba7d65e187a0358c70b925ef5dda0da](https://horizon-testnet.stellar.org/transactions/ad1e63c8fae1aa2dfb805c0248288fff6ba7d65e187a0358c70b925ef5dda0da)
- Vote in ledger 6495976 [2fbc6ca0c68c95f4d6d3a3fed57216292df5c01f2ccc33917cb06ae3776412c7](https://horizon-testnet.stellar.org/transactions/2fbc6ca0c68c95f4d6d3a3fed57216292df5c01f2ccc33917cb06ae3776412c7)
- Vote in ledger 6495977 [409194c5af6fb3284bc78e44cd68d4359c37db5797e311f78adcabba52f69b38](https://horizon-testnet.stellar.org/transactions/409194c5af6fb3284bc78e44cd68d4359c37db5797e311f78adcabba52f69b38)
- Vote in ledger 6495978 [4b19f1a56bb5afb5fcf111564947d05010b21194a5a876f82f5021ba9e594729](https://horizon-testnet.stellar.org/transactions/4b19f1a56bb5afb5fcf111564947d05010b21194a5a876f82f5021ba9e594729)
- Vote in ledger 6495979 [5eba7c13106dbaa97ee5047918d3f381edc7b022acaf875b2ab6c45faf3c179d](https://horizon-testnet.stellar.org/transactions/5eba7c13106dbaa97ee5047918d3f381edc7b022acaf875b2ab6c45faf3c179d)

### Partitioned

`CD72KPB7HXMBOJY4ITLVKJ4TQTD4IELRL25QVX77F423TLB5L6KZ3SBQ`

- Upload [5ada21e6fb0b2709c4df64f86fa44af04e404aaa84703ee311c293174d1e1b4e](https://horizon-testnet.stellar.org/transactions/5ada21e6fb0b2709c4df64f86fa44af04e404aaa84703ee311c293174d1e1b4e)
- Deploy [34d0c6919fc616b89582b0eafd24da5b0aaedab6f4210e10c76fc2acf9a4fe08](https://horizon-testnet.stellar.org/transactions/34d0c6919fc616b89582b0eafd24da5b0aaedab6f4210e10c76fc2acf9a4fe08)
- Vote in ledger 6495991 [926ab58281a1cb1f9a644590230a7fac2b728c4251453f0fd413d391900d5265](https://horizon-testnet.stellar.org/transactions/926ab58281a1cb1f9a644590230a7fac2b728c4251453f0fd413d391900d5265)
- Vote in ledger 6495992 [6846c8b844d4a74a24b09a23ba7fb08ba9d89c9eb7d175b41f71588f01c47897](https://horizon-testnet.stellar.org/transactions/6846c8b844d4a74a24b09a23ba7fb08ba9d89c9eb7d175b41f71588f01c47897)
- Vote in ledger 6495993 [94f93ac6430d441c571f98920f174ecaf2b2c3064dc07540e4e443dd25e701c9](https://horizon-testnet.stellar.org/transactions/94f93ac6430d441c571f98920f174ecaf2b2c3064dc07540e4e443dd25e701c9)
- Vote in ledger 6495994 [fa90cafa39e78336e99736bdae422576ae84734f5f8e05a3974fa6b39fda8e59](https://horizon-testnet.stellar.org/transactions/fa90cafa39e78336e99736bdae422576ae84734f5f8e05a3974fa6b39fda8e59)
