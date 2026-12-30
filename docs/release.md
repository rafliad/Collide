# Release the standalone npm package

The repository root and downloadable web preview remain private in npm metadata. Only the dedicated release archive is prepared for registry publication. GitHub Actions builds and tests it without a publishing token. Merging a PR never publishes a package.

## Select a scope

Create and verify an [npm account](https://www.npmjs.com/signup). Use your exact npm username or an organization where you have publishing rights. The Verify workflow uses the repository variable COLLIDE_NPM_SCOPE including the @ prefix. The fallback @rafliad is provisional. A missing registry entry does not establish ownership. Set the variable before building the candidate if the scope differs.

## Prepare and inspect

Download the collide-release artifact from a trusted successful Verify run for the intended master revision. Extract the ZIP, keep collide-release.tgz intact and compare its SHA-256 with the release-candidate job summary. In PowerShell use the following commands.

```powershell
Get-FileHash ./collide-release.tgz -Algorithm SHA256
tar -xOf ./collide-release.tgz package/package.json
npm publish ./collide-release.tgz --access public --ignore-scripts --dry-run
```

To build locally instead, use Node 24 with npm 11 from a clean checkout. Substitute your own scope in both commands.

```sh
npm ci
npm run pack:release -- @yourname
npm run smoke:release -- @yourname
```

The local file is dist/collide-release.tgz. The smoke test installs the archive into a temporary directory, exercises the CLI and both MCP entry points and runs npm publish in dry-run mode. For subsequent releases, update the version in scripts/release.mjs first.

## Publish deliberately

Use a trusted local terminal. Sign in with npm login, complete the browser verification and check npm whoami. Confirm that the scope in the inspected manifest belongs to you and the intended version is unused. Stop on any mismatch. Never share passwords, tokens or one-time codes in chat.

Only when ready for a public release, in the folder containing the tested archive run

```sh
npm publish ./collide-release.tgz --access public --ignore-scripts
```

Verify the published version with npm view and run the demo from a fresh directory. Replace @yourname with the verified scope.

```sh
npm view @yourname/collide@0.1.0 version
npx --yes @yourname/collide@0.1.0 demo
```

Only then advertise the registry command. Until then, use the hosted preview.
