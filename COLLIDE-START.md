# COLLIDE • Owner and agent handoff

**Decision.** Build a browser profiler and a local MCP adapter around one library. Show developers which transactions touch the same ledger entry, why each pair conflicts and which overlaps would remain after a hypothetical change. Make that explanation reproducible from actual Stellar Testnet data.

**Starting point.** This is a specification and reference data pack. It contains verified inputs, an independent check and acceptance criteria. The app, CI and MCP server are work for the implementation agent.

## Start from a new repo

1. Create an empty GitHub repository, e.g. collide, and clone it. Unzip the contents of this archive at its root. Check that AGENTS.md, docs/, fixtures/, checks/ and .github/ are present. In an existing repository merge any instruction or template files carefully.
2. Open the repo in your coding agent. Paste the prompt below. Use WSL or a regular Node 24 environment. A Stellar account is unnecessary.
3. Start reviewing at P1. The call traces and exact edge reasons are a stronger proof than a graph screenshot. Keep P5 optional. Reserve time for P6 even if the scheduler gets cut.
4. For a later review share the GitHub URL, PR number or branch and commit SHA, plus any private-repo access needed. The review should independently check the gate, not trust a checked box.

## Copy this into the coding agent

> Implement COLLIDE in this repository following AGENTS.md and docs/04-phases.md. Work sequentially through P0–P4 and P6. Add P5 before P6 only when the core is green and there is sufficient time. Start by checking the fixture oracle. Keep production logic independent. Create a reviewable change per phase with evidence in STATUS.md. At each gate run all required checks and fix failures before advancing dependent work. If blocked, document the exact blocker and continue independent work. Return a short summary per phase with test results, commands to reproduce, affected files and remaining risks. Do not publish or submit anything.

## What counts as a win

Load Testnet ledger 6470855 offline. Show 34 eligible calls, 6 unique conflicting pairs and 3 contested keys. Select the most contested key. Ignoring just this key in the model leaves 3 pairs. Explain the other causes. Run the same analysis via MCP. Finally load a different recent ledger live. No precomputed numbers in the UI.

## Reading order

| File | Question answered |
|---|---|
| [Product](docs/01-product.md) | Who uses it and what do they see? |
| [Engine and ERD](docs/02-engine.md) | What is a conflict and how is it computed? |
| [Interfaces](docs/03-interfaces.md) | How do Testnet, browser and MCP connect? |
| [Phase gates](docs/04-phases.md) | What should be built first and what proves completion? |
| [Verification](docs/05-verification.md) | How will reviewers and judges reproduce it? |
| [Progress](STATUS.md) | What actually passed? |

The 50-hour conversation estimate was wall time. Budget about 24 focus hours for required work plus sleep, review, submission and contingency. Revise at P1. The agent should check the current DoraHacks deadline directly. Target an internal freeze by Dec 29, 2026, 20:00 WIB if that leaves sufficient margin. All times here are planning estimates.
