# P3 live Testnet evidence

These public transactions were submitted by other Testnet participants. The
profiler read the envelopes and compared declared access. It did not measure
execution times or determine whether either call changed the shared value.

## Online checks on 2026-12-28 UTC

Both commands queried Horizon with failed transactions included and ascending
order. The count columns separate unsuccessful transactions, successful
non-invocations and successful host-function invocations.

| UTC | Command | Ledger and endpoint | Received | Failed | Other | Eligible | Pairs | Isolates | Contested keys |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 03:48:55 | `npm run smoke:live -- 6481194 --save` | [6481194](https://horizon-testnet.stellar.org/ledgers/6481194/transactions?limit=200&include_failed=true&order=asc) | 69 | 1 | 10 | 58 | 65 | 20 | 80 |
| 03:52:40 | `npm run smoke:live` | [6481259](https://horizon-testnet.stellar.org/ledgers/6481259/transactions?limit=200&include_failed=true&order=asc) | 70 | 6 | 19 | 45 | 50 | 20 | 36 |

Ledger 6481194 closed at 03:47:11 UTC. With `npm run demo` running,
`node scripts/replay-live.mjs 6481194` reopened the [live URL](http://127.0.0.1:4173/?ledger=6481194)
in two fresh Chrome pages at 03:52:18 (1440px) and 03:52:20 (390px).
Each page showed all four expected metrics. Reanalyzing each API response
reproduced the complete sorted report from the saved input, including every
edge, key and hotspot. This test requires retained Testnet history.

## Independent write check

Use the [reduced recording](../fixtures/testnet-6481194.json). Its source
and closing time come from Horizon. Only the transaction hashes, success
flags and original envelopes remain in the records.

| Record index | Outer transaction hash | Access | Footprint position |
|---:|---|---|---|
| 37 | `09779d1418fb84e365a99ef53e0b0093dc538392776c4aa95eaa3c55986a8e56` | W | `readWrite[1]` |
| 46 | `cbbf57570e14319bba4064c632aac3558f4f9f6452a1853c55f85f4e7472ecfc` | W | `readWrite[0]` |

1. Decode each zero-based record's `envelope_xdr` using Stellar SDK 17.5.0
   with `TransactionBuilder.fromXDR(envelope_xdr, Networks.TESTNET)`.
   Compare `Buffer.from(outer.hash()).toString('hex')` with the listed hash.
2. Both outer envelopes are fee bumps. Keep the outer hashes as the pair
   identifiers. Follow the inner invocation's footprint at
   `outer.innerTransaction.toEnvelope().v1.tx.ext.sorobanData.resources.footprint`.
   Serialize the indicated write key using `toXDR('base64')`.
3. Each result equals the full value below. The shared write permission
   explains why the pair qualifies even without a decoded label.

```text
AAAABgAAAAH3tcSuTooIHSzp8QBhf0j3+dA1kOlA8Z8nViFhfXSYQwAAABAAAAABAAAAAgAAAA8AAAADQmFsAAAAABIAAAAAAAAAAETOD3HeXflIQ6E/y14lXA7GP3uFKi/UbMO14KqfFM+uAAAAAQ==
```

To repeat offline after installation, run `npm test -- tests/replay.test.ts`.
The [test](../tests/replay.test.ts) checks the SDK paths directly before
comparing the engine output. After Testnet resets, import the recording via
**Import JSON**. The app labels imports unverified because hash consistency
cannot establish ledger inclusion.
