# Optional Cloudflare Workers deployment

The local demo remains the default. No workflow publishes the app. Deploy from the repository root after reviewing the build and choosing a unique Worker name. Use an account you control. No bindings, database, wallet, Testnet credentials or MCP server are needed.

```sh
npm ci
npm run verify
npx --yes wrangler@4.177.0 deploy --dry-run
npx --yes wrangler@4.177.0 dev --local
```

Check the preview URL, then visit /#voting, expand both layouts and reset the example. Use latest followed by Load ledger should return Testnet data if the preview can reach Horizon. A recorded example must work without that network. Stop the preview before the next step.

Only if you intend to publish publicly, sign in to the target account, confirm it and deploy. Change the example name to avoid replacing an existing Worker.

```sh
npx --yes wrangler@4.177.0 login
npx --yes wrangler@4.177.0 whoami
npx --yes wrangler@4.177.0 deploy --name your-unique-collide-name
```

Workers Assets serves only dist/web. The Worker handles read-only latest and ledger requests under /api/testnet/ with the same bounded Horizon transport used locally. The browser validates envelopes and computes reports. File imports remain in the browser. The local MCP transport and health check are not hosted. Keep the root URL, since the app uses root-relative paths.

After deployment verify the generated URL, live loading, a rejected invalid sequence, the comparison and the puzzle. Configure rate limits and monitor usage before advertising a public endpoint. Roll back via the Worker deployment history or remove the new Worker if the checks fail.
