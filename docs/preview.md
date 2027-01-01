# Try COLLIDE without cloning the repository

Run `npx --yes @collide-official/cli@0.1.0 profile CONTRACT_ID` with a Testnet contract address for discovery and sample generation. See the [comparison walkthrough](https://github.com/rafliad/Collide/blob/master/docs/discovery.md).

With Node 24 and npm, run [COLLIDE from npm](https://www.npmjs.com/package/@collide-official/cli). No global installation is required. The first command uses saved simulations. The second sends public inputs to Stellar Testnet.

```sh
npx --yes @collide-official/cli@0.1.0 demo
npx --yes @collide-official/cli@0.1.0 profile
```

## Optional preview archive

In the web explorer, choose **Get started → CLI → Download preview**. Keep the .tgz intact. The same archive is available from GitHub Actions as described below.

Use Node 24 with npm. Open a successful [Verify run](https://github.com/rafliad/Collide/actions/workflows/verify.yml) for a revision you trust that includes the preview. Download the **collide-preview** artifact. Extract the GitHub ZIP and keep the .tgz intact. From its folder run

```sh
npx --yes ./collide-preview.tgz demo
npx --yes ./collide-preview.tgz init
```

npm downloads dependencies on first use. The demo then works offline using saved Stellar Testnet simulations. Four selected votes go from six potential conflicts to zero. The total query needs six read-only entries instead of three.

The second command creates a new collide-starter folder. Open its README for editable scenarios, regression checks and a stable MCP installation. It refuses to overwrite an existing directory. Only explicit simulation and live ledger lookups send inputs to Stellar services. Use public test data.

Run the same command with --help for all options. The archive contains the local CLI and stdio MCP server. The web explorer and Rust voting harness stay separate. This preview is unpublished.

## Profile your own Testnet contract

From the folder containing the preview archive, use Node 24 and run

```sh
npx --yes ./collide-preview.tgz profile
```

Enter your deployed contract address (C…), a public source account (G…), the method name and its argument types in order. For a voting method taking an address and a candidate number, type `address u32`. Then give sample values for each independent call. Press Enter at the source prompt on later calls to reuse the first source. Choose inputs that reflect different users or operations. Repeating identical inputs measures repeated contention on that same path.

Pressing Enter at the **first** prompt instead runs four illustrative votes on the bundled Testnet contract. This makes live RPC requests and depends on deployment availability. Use `demo` for an offline example.

Use only public test values. COLLIDE sends unsigned calls to the public Stellar Testnet RPC. No wallet or transaction submission is involved. Each simulation starts from network state independently. Check ledger numbers for drift. The wizard supports 2–200 calls of one method and up to 32 arguments per call. Use address, u32, i32, bool, symbol or string, or press Enter for no arguments. For complex ScVals and mixed methods use a [scenario file](https://github.com/rafliad/Collide/blob/master/docs/capture.md).

The new collide-profile folder contains reusable scenario.json, the explorer's capture.json and a report.json with potential conflict counts and up to ten ranked keys. Labels may repeat. Use the full key for identity. If simulation fails, the scenario remains for editing. Choose a fresh folder with --out for retries. Keep these files out of public repositories unless you intend to share the inputs.

To profile a second deployment, replace CANDIDATE_ID with its contract address. Passing a scenario starts simulation immediately. This preserves the original call IDs and arguments. Verify that both deployments have equivalent initial state and behavior.

```sh
npx --yes ./collide-preview.tgz profile collide-profile/scenario.json --contract CANDIDATE_ID --out candidate
npx --yes ./collide-preview.tgz compare collide-profile/capture.json candidate/capture.json
```

Use --json for a machine-readable report on stdout. Prompts and progress go to stderr. A failed profile exits 2.

## Build and verify from source

From the repository root run

```sh
npm ci
npm run pack:preview
npm run smoke:preview
```

The package builder compiles the Node modules in a temporary folder and derives the runtime dependency lock from the project lockfile. It writes dist/collide-preview.tgz. The smoke test runs the archive outside the checkout.
