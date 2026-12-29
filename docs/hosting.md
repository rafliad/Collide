# Optional Vercel deployment

The local demo remains the default. No workflow publishes the app. The Vercel configuration serves the Vite build from `dist/web` and runs two read-only Node.js functions. No environment variables, database, wallet, Testnet credentials or MCP server are needed.

## Before deployment

From the repository root, use Node 24 and run:

```sh
npm ci
npm run verify
npm run smoke:mcp
npm run demo
```

Open the local preview URL, try `/#voting`, expand both layouts and reset the example. Use latest followed by Load ledger to check live Testnet data. A recorded example works without the network. Stop the preview when finished.

## Connect Vercel

1. Sign in to [Vercel](https://vercel.com/new) and import `rafliad/Collide` from GitHub. Authorize only the repository you intend to deploy.
2. Select the `master` production branch and repository root (`.`). Use the Vite framework preset, Node.js 24.x and the default npm install command. The checked-in `vercel.json` sets the build command (`npm run build`) and output directory (`dist/web`). Do not override them with conflicting settings.
3. Leave environment variables empty. Review the target account and project before clicking Deploy. Importing the repository enables deployments through its Vercel Git integration; no Vercel tokens belong in this repository.
4. Open the deployment URL and perform the checks below. If preview deployment protection is enabled, use the production URL for the public demo only when you are ready to share it.

## Verify the deployed URL

- Open `/` and `/#voting`, expand the comparison, reset the example, and check the scheduling puzzle.
- Open `/api/testnet/latest` and confirm a JSON sequence. Open `/api/testnet/ledger?sequence=NUMBER` with that sequence; expect a JSON batch, or an explicit upstream/limit error.
- Verify `/api/testnet/ledger?sequence=0` returns HTTP 400 with a JSON `BAD_INPUT` error.
- Use latest and Load ledger in the web UI to confirm the browser can read the API from the same origin.

Both API functions use the same bounded Horizon Testnet transport as the local demo and reject cross-origin or malformed requests. The hosted ledger response is capped at 4 MiB, below Vercel's 4.5 MB function payload limit; larger ledgers return HTTP 413 rather than partial data. Local analysis retains its original 5 MiB limit. The browser validates envelopes and computes reports. File imports remain in the browser; local MCP and the local health check are not hosted. Keep the project at the root URL because the app uses root-relative paths.

Before advertising the endpoint, monitor usage and configure rate limits as appropriate. Roll back using the Vercel deployment history or remove the new project if checks fail.
