# COLLIDE

The [product requirements](docs/01-product.md) define the audience, workflows,
accessibility and scope. Soroban developers need to identify a shared ledger
entry, inspect the permissions that create a conflict, and see what remains
after a hypothetical exclusion. The [review walkthrough](docs/05-verification.md)
uses recorded Testnet data and distinguishes potential conflicts from latency.

## Platform

Web, with offline access to the recorded example and local imports. The graph
and keyboard-accessible table share the same evidence on desktop and mobile.

## Stack

React and Vite consume the shared TypeScript engine. See the [architecture](docs/02-engine.md)
and [interface contracts](docs/03-interfaces.md) for boundaries and formats.
