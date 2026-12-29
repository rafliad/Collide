# One-minute walkthrough

| Time | Action | Narration |
|---|---|---|
| 0–10 s | Open the recorded example. Select a galaxy link marked 3 and inspect its write permissions. | Four calls share one balance. Would changing its storage remove every overlap? |
| 10–20 s | Choose Balance → Exclude key. Select a 2 and expand both serialized keys. | Three pairs remain. They still touch two shared Reserve entries. Check these before refactoring. |
| 20–35 s | Reset and open Voting. Click each card. | We built two voting contracts and ran the same 100 local voters. One counter produced 4,950 conflicting pairs. Four balanced counters produced 1,200. Reading the total takes four lookups. |
| 35–50 s | Point to Recorded Testnet votes. Open a vote link. | We also deployed both versions to Testnet. Our four voters used four distinct partitions. Their footprints overlapped in six pairs with one counter and zero with four. These were separate ledgers. |
| 50–60 s | Return to the inspector. Show the MCP output or run the verifier. | COLLIDE shows which keys explain a conflict. These measurements describe access patterns. Benchmark latency separately. |

Use the saved envelopes if Testnet history has expired. Run the commands in [Testnet evidence](testnet.md) before recording.
