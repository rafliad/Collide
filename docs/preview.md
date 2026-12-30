# Try COLLIDE without cloning the repository

Use Node 24 with npm. Open a successful [Verify run](https://github.com/rafliad/Collide/actions/workflows/verify.yml) for a revision you trust that includes the preview. Download the **collide-preview** artifact. Extract the GitHub ZIP and keep the .tgz intact. From its folder run

```sh
npx --yes ./collide-preview.tgz demo
npx --yes ./collide-preview.tgz init
```

npm downloads dependencies on first use. The demo then works offline using saved Stellar Testnet simulations. Four selected votes go from six potential conflicts to zero. The total query needs six read-only entries instead of three.

The second command creates a new collide-starter folder. Open its README for editable scenarios, regression checks and a stable MCP installation. It refuses to overwrite an existing directory. Only explicit simulation and live ledger lookups send inputs to Stellar services. Use public test data.

Run the same command with --help for all options. The archive contains the local CLI and stdio MCP server. The web explorer and Rust voting harness stay separate. This preview is unpublished.

## Build and verify from source

From the repository root run

```sh
npm ci
npm run pack:preview
npm run smoke:preview
```

The package builder compiles the Node modules in a temporary folder and derives the runtime dependency lock from the project lockfile. It writes dist/collide-preview.tgz. The smoke test runs the archive outside the checkout.
