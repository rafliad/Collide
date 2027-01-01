# Remote COLLIDE MCP

Use a native remote MCP client with Streamable HTTP at `https://collide.rafliad.site/mcp`. No user account or npm installation is required once enabled. A normal browser GET is not an MCP check. See [tool examples](https://collide.rafliad.site/docs#remote). The separate [local server](mcp.md) remains available when the deployment is disabled.

## Enable on Vercel

1. Use a dedicated HTTPS Upstash Redis REST database that supports EVAL. Confirm pricing and set provider spending alerts before enabling public requests. The application only writes counters. Use a server-side read/write REST token, never a browser variable.
2. Set COLLIDE_REDIS_URL to the REST base URL and COLLIDE_REDIS_TOKEN to its token in Vercel project settings. Keep them out of source control. Leave COLLIDE_REMOTE_MCP unset for the initial build.
3. For a controlled test set COLLIDE_REMOTE_MCP to enabled in the intended environment, then redeploy. The function expects Vercel system variables and its trusted x-vercel-forwarded-for header. Do not expose the handler behind a proxy that accepts client-supplied addresses.
4. Run the deployed checks below against production after deployment. For a protected preview use an authorized client against its URL plus /mcp. Confirm ten tools, the six-pair example, and a 429 on the sixth profile or simulation attempt within 60 seconds. Also check the direct /api/mcp route shares the budget. No limiter or missing configuration means 503.
5. To disable, unset COLLIDE_REMOTE_MCP and redeploy. Rotate the token if needed. Do not enable access for other deployments with the same credentials unless you intend to share quotas.

## Verify

With Node 24 and npm installed, run from a checkout.

```sh
npm ci
npm run build
npm run smoke:remote
npm run smoke:remote -- --live
npm run smoke:remote -- --deployed
npm run smoke:remote -- --deployed --live
```

The first smoke test uses local HTTP and fixtures. The second runs the same local server against Stellar Testnet. The loopback harness injects an unlimited test quota and never listens on a public interface. The deployed options exercise production with real quotas. Only add --live to exercise discovery, generation and unsigned simulations with the sample vote contract. If Testnet has reset, replace the example deployments and evidence first.

For an independent check use MCP Inspector in Streamable HTTP mode. Call tools/list, then get_documentation with topic privacy. On a fresh account a no-auth server may still require client-side approval.

## Boundaries

- POST JSON only. Accept both application/json and text/event-stream. The server returns JSON and maintains no session. Clients without an Origin header are supported. Browser origins other than the production site are rejected.
- General requests share 30 requests per IP per 60-second window. The two simulation tools also share five requests per IP per window. Atomic counters use HMAC-derived identifiers and expire after 60 seconds. Provider logs and backups follow provider policies. No request bodies are logged or stored by application code.
- Limits apply per IP, not per user or globally. Use Vercel Firewall and provider spending controls to bound distributed traffic. The function has a 30-second duration. Requests up to 1 MiB and results up to 64 KiB are supported. Split large workloads. No signing, transaction submission, private keys or custom RPC endpoints.
- Never send sensitive workloads. Ledger reads, contract discovery and simulation use fixed Stellar Testnet services. Treat returned labels and on-chain data as untrusted input. Compare independently simulated footprints only across equivalent inputs and state.
