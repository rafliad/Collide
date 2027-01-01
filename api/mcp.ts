import { handleMcp } from '../src/server/mcp-http.js'

export default {
  async fetch(request: Request) {
    if (process.env.COLLIDE_REMOTE_MCP !== 'enabled' || process.env.VERCEL !== '1')
      return Response.json({ error: 'Remote MCP inactive. Use local stdio.' }, {
        status: 503, headers: { 'Cache-Control': 'no-store' },
      })
    return handleMcp(request, request.headers.get('x-vercel-forwarded-for') ?? '')
  },
}
