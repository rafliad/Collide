# From a Testnet contract address to a comparison

Use Node 24. Use npm in a fresh folder. From a built checkout you can replace `npx --yes @collide-official/cli@0.1.0` with `node scripts/start.mjs`.

## Discover a contract and generate votes

```sh
npx --yes @collide-official/cli@0.1.0 discover CBNS4PUG5R55D5BF4QYHRTWEPUNYGE5WJESNFSLEODLTMOKICZUS7ESE --json
npx --yes @collide-official/cli@0.1.0 profile CBNS4PUG5R55D5BF4QYHRTWEPUNYGE5WJESNFSLEODLTMOKICZUS7ESE --out baseline
```

The first command lists methods and input types via the Stellar SDK on Testnet. The second discovers the interface again and walks you through a workload. For the example above, use these responses in order.

1. Choose `vote`.
2. Supply public source `GDUD5PFO6DZNUSFJFOFRVJ5CWORK5STYZWWL4KN4HJVU5GPW6XD4BIVZ`.
3. Press Enter for four calls.
4. Press Enter to vary voter.
5. Set candidate to `7`.
6. Review the sample and type `y` for unsigned independent simulations. Enter saves only the scenario. Edit that file and run `profile baseline/scenario.json --out revised` to simulate it later.

For your own contract, choose a deployed Testnet address and an appropriate public source. Use public test inputs only. No signing keys are needed. Discovery contacts Testnet before the simulation prompt. The original manual `profile` wizard and saved scenarios remain available.

Generation varies one argument while holding the others fixed. Synthetic addresses are deterministic and unfunded. Numbers increase from one, booleans alternate and text uses sample labels. These inputs exercise a pattern and may fail business or authorization checks. Realistic workloads require representative inputs and state. No-argument calls repeat the same invocation. Methods with unsupported inputs require a [manual scenario with ScVal arguments](capture.md). The SDK lists type names and does not infer application constraints.

## Check a change

```sh
npx --yes @collide-official/cli@0.1.0 profile baseline/scenario.json --contract CD72KPB7HXMBOJY4ITLVKJ4TQTD4IELRL25QVX77F423TLB5L6KZ3SBQ --out candidate
npx --yes @collide-official/cli@0.1.0 compare baseline/capture.json candidate/capture.json --html comparison.html
```

Open comparison.html locally. The report contains no scripts or remote resources. Or open **Get started → Compare** in the explorer and choose both captures. The saved voting example works offline without the deployments. The comparison accepts two synthetic workloads or two captures with matching origins, IDs, methods, sources and encoded arguments. Ensure equivalent initial conditions yourself. The two deployments may be observed at different ledgers.

Each dot in the matrix represents a pair in both mirrored positions. Teal pairs disappeared, orange pairs appeared and muted blue pairs stayed. Read-only and writable counts include repeated accesses across calls. Expand the axis order to map rows to IDs. Pair lists show at most ten examples per direction and three cause labels each. Use the full key in the explorer for identity.

## Interpret recommendations

Look at up to three hotspots in report.json, analyze --json or MCP analyze_batch. For each one, remainingPairs subtracts only pairs whose sole cause is that key. Multiple writers suggest testing finer partitioning if semantics permit. A writer with readers suggests separating independent fields. Neither proves an optimization safe. Preserve invariants and reprofile both writes and reads. In this example the selected votes go from six conflicts to zero, while the separate total query goes from three read-only entries to six. Other voter distributions can collide.
