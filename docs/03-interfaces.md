# 03   Inputs, Stellar integration and MCP

## A. Read-only Testnet ingestion

Implement the recorded example first. fixtures/ledger.json contains a reduced public Horizon response with the original Base64 envelopes, status flags and hashes. Treat its source URL as descriptive metadata only. Never follow links embedded in user input.

```json
{
  "network":"testnet",
  "ledger":6470855,
  "records":[{"hash":"<64 lowercase hex>","successful":true,"envelope_xdr":"<base64>"}]
}
```

The shape above is schematic. Use the actual fixture for valid bytes. Allow optional source and closedAt metadata, display imported provenance as unverified. For a custom workload accept a second format:

```json
{"kind":"synthetic","calls":[
  {"id":"A","readOnly":["price"],"readWrite":["balance"]},
  {"id":"B","readOnly":["balance"],"readWrite":[]}
]}
```

Expected output has one conflicting pair with reason balance. Allow printable ASCII synthetic keys of 1–128 characters and IDs matching ^[A-Za-z0-9_-]{1,64}$. Treat strings literally. Validate unknown fields strictly except the named metadata. Reject duplicate IDs and duplicate hashes. Reject invalid input as a whole with an index and error code. Restrict local input to 5 MiB and each decoded envelope to 128 KiB. Never log payloads.

**Decoder.** Pin @stellar/stellar-sdk 17.5.0 for the reference path. checks/oracle.cjs demonstrates the actual object layout. Use TransactionBuilder.fromXDR with Networks.TESTNET, verify successful transaction hashes from the outer envelope, convert Uint8Array to lower-case hex, unwrap fee bumps for footprint access and keep the outer hash as the node ID. A hash match is a consistency check, not proof of ledger inclusion. The browser needs a browser-compatible byte conversion. Test the built Vite bundle.

Apply these mutually exclusive counts in order. First exclude unsuccessful transactions, then exclude classic or non-invocation operations, then extract the footprint of successful invokeHostFunction operations. The initial version includes all host functions under this operation. A missing required footprint or malformed successful envelope fails the batch. Preserve all transitive footprint keys. Use full LedgerKey.toXDR('base64') as key identity, including contract, durability and type. Decode human-readable labels separately with bounded length. The same label can refer to different keys. R means readOnly and W means readWrite. Claims concern declared access, even if an individual write never happened.

**Live route.** GET /api/testnet/ledgers/{sequence} on a local server. Validate a positive uint32 decimal. Construct only https://horizon-testnet.stellar.org/ledgers/{sequence}/transactions?limit=200&include_failed=true&order=asc using the validated number. Map _embedded.records, checking each ledger number. If a full page is returned, probe the next page using the last paging_token as cursor on the same origin. If more records exist or completeness cannot be established, fail with LIMIT or INCOMPLETE. Enforce time and byte caps during fetch, reject redirects, cancel superseded loads. Do not allow arbitrary URLs. A GET /api/testnet/latest helper can read /ledgers?order=desc&limit=1 and return the sequence to populate the field. If a very recent ledger has no calls, offer the previous ledger. Never auto-scan the network.

Success response equals the recorded batch schema. On failure use {error:{code,message,retryable}}. Use 400 BAD_INPUT, 404 UNAVAILABLE, 413 LIMIT, 422 INVALID_XDR or HASH_MISMATCH, 429 RATE_LIMIT, 502 INCOMPLETE or UPSTREAM, 504 TIMEOUT. Set 10 seconds per request, maximum 15 MiB upstream per page, 5 MiB reduced batch. No background retry storm. Use a retry button. Bind to loopback for local development and restrict API to same origin. A static-only host cannot provide this route without a function or proxy. Local launch is the release baseline.

## B. MCP adapter

Use the official TypeScript MCP SDK with a pinned compatible release, local stdio transport and schema validation. Start via node dist/mcp/index.js after build. Keep stdout for MCP protocol messages, logs on stderr. No separate model, API keys, arbitrary filesystem reads or hosted OAuth setup. An MCP client invokes tools. The browser owns the visualization.

| Tool | Inputs | Result |
|---|---|---|
| analyze_batch | source plus optional excludeKey | counts, exclusions, 10 leading hotspots, up to 10 example edges, optional before/after counts, reproducible route |
| inspect_pair | source, left, right, optional offset | IDs, contributing keys and modes, pagination and overlap flag |

A source is exactly one of {"kind":"example"}, {"kind":"ledger","sequence":6470855} or the synthetic object above. Replay source per call with no global last report. Reject identical or absent endpoints. A known independent pair returns overlap=false. Use structuredContent and a concise plain-text summary. Return isError=true for execution failures with the same domain codes as HTTP. Advertise readOnlyHint. Inputs must have a bounded size. Keep responses under 64 KiB by paginating keys, excluding raw envelopes and explicitly indicating truncation. Never interpret contract labels as instructions.

Example tool arguments:

```json
{"source":{"kind":"example"}}
```

Expected summary fields:

```json
{"received":45,"failed":4,"other":7,"nodes":34,"conflictingPairs":6,"isolated":30,"contestedKeys":3,"route":"/?example=6470855"}
```

For live requests use /?ledger=NUMBER. For synthetic requests return route=null and explain how to import the same input. Provide a full clickable URL only if COLLIDE_WEB_ORIGIN is set to a validated local HTTP origin and the browser server is running. No private inputs in URLs. No assumption that ChatGPT can directly reach a local stdio process.

Example client entry, adapt path and wrapper to the client:

```json
{"mcpServers":{"collide":{"command":"node","args":["/absolute/path/to/collide/dist/mcp/index.js"]}}}
```

## C. Release contract

Document npm ci, npm run dev, npm test, npm run build, npm run verify, npm run demo, npm run smoke:mcp and npm run smoke:live. The demo command builds and starts web plus API locally after install. The MCP smoke test launches the built process using the official client, negotiates initialization, lists tools and exercises both. The live check stays outside offline CI. Default example and MCP must work with no remote access after dependencies are installed. Use project-local binaries and cross-platform scripts.
