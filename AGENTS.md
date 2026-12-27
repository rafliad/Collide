# COLLIDE implementation instructions

Build a read-only Soroban transaction contention profiler for Stellar Hacks Full Orbit. The first user is a developer investigating why independent-looking contract calls touch the same ledger entries. The judge should reproduce one real finding in under a minute. The code in checks/ is a reference oracle only. The application remains to be implemented.

## First task

Read COLLIDE-START.md, docs/01-product.md, docs/02-engine.md, docs/03-interfaces.md, docs/04-phases.md and docs/05-verification.md. Inspect the repository and respect its current setup. Start at the first unfinished phase. For a fresh checkout do P0 first, then P1 if assigned a full build. Do not spend the first session redesigning the product.

- Keep each phase independently reviewable in a separate commit or PR. Use the phase ID in the title. Update STATUS.md with evidence after running the tests. Do not mark a phase passed if a required check failed or was skipped. Separate implementation status from reviewer approval. If tasked with the entire build, continue after each passing gate without waiting for review unless the owner requests a pause.
- Implement only the requested scope. Prefer the smallest complete path P0–P4, then P6. P5 is optional. A deadline never justifies hardcoding a report. Keep all generated results traceable to input. Avoid edits to unrelated files. Never overwrite local user changes or push, publish, fund, sign or submit transactions without authorization.
- TypeScript strict, Node 24, npm with lockfile. Use one reusable pure engine. Keep I/O, SDK decoding, MCP and React outside it. Validate inputs at the boundary. Keep synthetic and observed data visibly separate. No database, AI model, wallet, key collection, smart contract deployment or third-party indexer needed for the core.
- If a platform detail disagrees with these notes, check the pinned SDK and official docs, add a minimal reproduction test, and document the decision. Preserve metric definitions unless explicitly revised. No silent scope changes.
- Never import the oracle or expected results into production. Fixtures must work after network access is removed. Run npm run verify before claiming readiness. State exactly what you ran, what failed and what remains. Include a quick reviewer walkthrough, measured results and next phase.
