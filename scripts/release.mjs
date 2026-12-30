// Build an npm candidate independently of the private web preview.
export function release(scope) {
  if (!/^@[a-z0-9][a-z0-9-]{0,62}$/.test(scope))
    throw new Error('Pass an npm scope such as @yourname')
  const name = scope + '/collide'
  const version = '0.1.0'
  const spec = name + '@' + version
  const manifest = {
    name, version,
    description: 'Profile Soroban storage contention from the terminal or a local MCP client',
    repository: { type: 'git', url: 'git+https://github.com/rafliad/Collide.git' },
    homepage: 'https://github.com/rafliad/Collide#readme',
    bugs: { url: 'https://github.com/rafliad/Collide/issues' },
    keywords: ['stellar', 'soroban', 'profiling', 'mcp'],
    publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
  }
  return { manifest, spec }
}
