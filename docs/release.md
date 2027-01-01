# Release the standalone npm package

The repository root and downloadable web preview remain private in npm metadata. Only the dedicated release archive is prepared for registry publication. GitHub Actions builds and tests it without a publishing token. Merging a PR never publishes a package.

## Confirm the organization

The release target is `@collide-official/cli`. Sign in as an npm account with permission to publish public packages for the collide-official organization. The command installed by the package remains `collide`.

## Prepare and inspect

Download the collide-release artifact from a trusted successful Verify run for the intended master revision. Extract the ZIP, keep collide-release.tgz intact and compare its SHA-256 with the release-candidate job summary. In PowerShell use the following commands.

```powershell
Get-FileHash ./collide-release.tgz -Algorithm SHA256
tar -xOf ./collide-release.tgz package/package.json
npm publish ./collide-release.tgz --access public --ignore-scripts --dry-run
```

To build locally instead, use Node 24 with npm 11 from a clean checkout.

```sh
npm ci
npm run pack:release
npm run smoke:release
```

The local file is dist/collide-release.tgz. The smoke test installs the archive into a temporary directory, exercises the CLI and both MCP entry points and runs npm publish in dry-run mode. For subsequent releases, update the version in scripts/release.mjs first.

## Publish deliberately

Use a trusted local terminal. Sign in with npm login, complete the browser verification and check npm whoami. Confirm that the scope in the inspected manifest belongs to you and the intended version is unused. Stop on any mismatch. Never share passwords, tokens or one-time codes in chat.

Only when ready for a public release, in the folder containing the tested archive run

```sh
npm publish ./collide-release.tgz --access public --ignore-scripts
```

Verify the published version with npm view and run the demo from a fresh directory.

```sh
npm view @collide-official/cli@0.1.0 version
npx --yes @collide-official/cli@0.1.0 demo
```

The first public release, @collide-official/cli@0.1.0, was verified on January 2, 2027. For future releases, substitute the new version throughout and update pinned examples only after verifying the public install.
