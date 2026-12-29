# COLLIDE galaxy migration

Base master c43b2d21c4b342e73d698509b9d49bc305eec7a2. Untracked strategy and wrangler.jsonc left untouched. No docs/current-state.md. Node 24.24.0 baseline npm run verify passed (41 tests, oracle, fixture and build). See galaxy/before-{desktop,mobile}.png.

Local cosmograph-main/cosmograph-main archive, no Git metadata. artifacts/cosmograph/package.json SHA256 AD872077AE549FAA4FB651A5BA9F38B90D7B3898F0379E194EDA5EEBBE1A5234. Root MIT copyright 2026 Interspace Venture. Inspected source only. The donor has no installed pnpm workspace, requires internal API/release packages and uses a separate presence backend. Leave donor untouched. Extract artifacts/cosmograph/src/components/{Scene,GalaxySystem,CameraControls}.tsx to src/web/galaxy for Canvas, Stars, adaptive resolution, lighting, procedural solar materials and damped orbit/focus. Omit postprocessing, texture files, models, research snapshot, store, flight, network and workspace dependencies. Use the existing report as the sole source of geometry.

## Review guide

Run `npm ci` and `npm run demo`, then open [ledger 6470855](http://127.0.0.1:4173/?example=6470855).
Choose a **3**, inspect the W/W permissions and select **Balance → Exclude key**.
The metrics change from 34 / 6 / 30 / 3 to 34 / 3 / 31 / 2. Select a **2** and expand the two
Reserve keys to compare the bytes. **Reset** restores six pairs. **Reset view** closes the overlay and restores the overview without changing the report.
Use **Voting** or **Puzzle** to explore the other workloads.

[Desktop](galaxy/after-desktop.png) · [Mobile](galaxy/after-mobile.png) ·
[Inspector](galaxy/inspector.png) · [Mobile inspector](galaxy/mobile-inspector.png) · [Exclusion](galaxy/excluded.png) · [Fallback](galaxy/fallback.png) ·
[Silent walkthrough](galaxy/walkthrough.mp4)

The 18-second video uses six Chrome screenshots at three seconds each. The automated run with motion
enabled reached the first screenshot at 3.1 seconds and the restored report at 11.2 seconds, including
deliberate pauses. These are local review timings, not Stellar performance measurements.

## Source and integration

The three adapted files have the same names under `artifacts/cosmograph/src/components/` in the
archive and `src/web/galaxy/` in COLLIDE. SHA-256 values below identify the input files.

| File | Adapted portion | Source SHA-256 |
| --- | --- | --- |
| Scene.tsx | Canvas, lighting, Stars, DPR monitoring, missed-click guard | 59B588ADFB3CC0C1249A922141AC560BC329F2C237C34E5B1577E3C4BFC65347 |
| GalaxySystem.tsx | Seeded solar granulation, glow sprite, procedural gas giant texture and batched orbit lines | 4DEC647902EA0EB837A5487BE0CBBF77385846DA28963B4EAED5CA288D99E64A |
| CameraControls.tsx | Cubic flight easing, interpolation and damped orbit settings | 289BA91DE0867EA9739816AEF1F75F80687DA6EDC673D85156EC51C87352B3B2 |

The unchanged [MIT license](../licenses/cosmograph-MIT.txt) matches the archive byte for byte.
[Notices](../THIRD-PARTY-NOTICES.txt) also travel with the web build. The Fiber npm package declared
MIT without shipping a license file. Its notice comes from the upstream repository because GitHub
could not resolve the npm gitHead.

COLLIDE retains React 19.3.1 and pins three and @types/three 0.187.0, @react-three/fiber 9.8.2,
and @react-three/drei 10.7.9 in package.json and package-lock.json. Direct drei imports and
Three's OrbitControls avoid incompatible three-stdlib declarations under strict NodeNext.
No compiler checks were disabled. The donor app was not run standalone.

- `src/web/galaxy/adapter.ts` projects model calls and exact report edges. Layout chooses the highest
  affected-pair key with a full-key tie break. A call has one body even when it touches several keys.
  Layout and camera position never affect the report.
- `src/web/galaxy/Galaxy.tsx` handles lazy loading, WebGL failure, focus and reduced motion. The system
  batches all conflict segments, instances anchors above twelve keys and disables picking on fading links.
  Above twelve pairs or six keys, corresponding floating labels are omitted to reduce clutter. The
  exact edges and keys remain available via Table / 2D. Dense lines may overlap visually.
- `index.html`, `src/web/main.tsx`, `src/web/orbit.svg`, `src/web/universe.css` and
  `src/web/Voting.tsx` supply the shell, metadata and navigation. Existing analysis, inspector,
  Horizon routes, voting contracts, puzzle, MCP, Vite and Vercel configuration remain in place.
- `tests/galaxy.test.ts` checks both fixtures, exclusion and 200 calls with 19,900 pairs.
  `scripts/smoke-web.mjs` exercises real WebGL in reduced motion and forces the 2D path for the
  full regression suite. Use `npm run smoke:web -- --galaxy-evidence` to refresh exclusion and fallback captures.

## Release evidence

December 29, 2026 on branch feat/cosmograph-galaxy-ui. Reviewer approval pending.

| Command | Observed result |
| --- | --- |
| npm ci --no-audit | 232 packages installed from the lockfile |
| npm run verify | Oracle, strict TypeScript, lint, 45 tests in 10 files including hosted handlers, fixture check and Vite passed |
| npm run build | Production client in dist/web, stdio entry in dist/mcp/index.js |
| npm run smoke:web -- --galaxy-evidence | Local requests only, Chrome WebGL and fallback passed. 80 distinct keys, invalid and oversize imports, cancellation, 4,950 vs 1,200 synthetic voting pairs, recorded 6 vs 0 across ledgers, two-round keyboard solution |
| npm run smoke:mcp | Stdio analysis, pair inspection, error cases, paging and stateless replay passed |
| npm run smoke:live | Horizon Testnet ledger 6502726, 19 received, 17 eligible, 1 pair, 15 isolated and 2 contested keys |

Vite reports large chunks and ignored client directives. Three emits a Clock deprecation warning in
development. The WebGL dependency chunk is lazy-loaded. Mobile testing used Chrome viewport emulation.
The Vercel CLI was present without a linked project. Only local production builds, preview and mocked
handler tests ran. No cloud build, deployment, push or event submission.

[Full Orbit rules, sections 4–5](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)
allow licensed third-party contributions and score work done during the event. Credit the renderer
as pre-existing. Use COLLIDE's own voting experiment for project activity and the recorded ledger
as an observed workload. Individual eligibility and submission remain with the owner.

## Full-screen inspector

The WebGL workspace uses the full viewport. The ledger and compact counts stay at the top left.
Data, Table / 2D and Inspector share a floating toolbar. The camera shifts for a side panel on
desktop or a bottom sheet on mobile. Escape closes the panel and retains the selection.
The map and table remain the default when WebGL is unavailable. Voting and Puzzle keep their own layouts.

The additional gas giant texture function comes from the same licensed GalaxySystem source above.
The orbit tracks adapt its single-buffer line technique to COLLIDE layout coordinates. The faint
background dust and orbit guides carry no analytical meaning. Only the lines between calls represent pairs.

## Orbital motion

The motion update follows the time-based phase calculation in the donor GalaxySystem.
Each call has a starting angle, lane radius and angular speed. Bodies on a lane keep their spacing.
Each frame updates the presentation coordinates first, then camera tracking, the batched line buffer
and cause labels. Both endpoints refer to the same coordinates as their respective planets. The
inspector still receives the engine edge. Pausing freezes the phase while allowing camera movement.
Manual orbit, pan or zoom releases tracking. The renderer switches to on-demand updates when hidden.

The single-page app keeps the existing hash routes. The opening wordmark is HTML and CSS, so the
React app can load behind it. It lasts about 2.9 seconds, can be skipped with Escape or the button,
and uses session storage to avoid replay in the same tab. Reduced motion, hash links and live ledger
URLs bypass it. If storage is unavailable a fresh load can replay the intro.

[Watch the intro, moving calls and camera tracking](galaxy/orbits.mp4) in the local Chrome recording.
