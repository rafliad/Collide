import { z } from 'zod'
import type { Tool } from '@modelcontextprotocol/sdk/types.js'
import { InputError } from '../core/index.js'

const id = z
  .string()
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/)
const keys = z
  .array(
    z
      .string()
      .max(128)
      .regex(/^[ -~]+$/),
  )
  .max(256)
const source = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('example') }),
  z.strictObject({ kind: z.literal('ledger'), sequence: z.int().min(1).max(0xffffffff) }),
  z.strictObject({
    kind: z.literal('synthetic'),
    calls: z.array(z.strictObject({ id, readOnly: keys, readWrite: keys })).max(200),
  }),
])
export type Source = z.infer<typeof source>

const analysis = z.strictObject({ source, excludeKey: z.string().min(1).max(174764).optional() })
const inspection = z.strictObject({
  source,
  left: id,
  right: id,
  offset: z.int().min(0).max(256).optional(),
})

function tool(name: string, description: string, schema: z.ZodObject): Tool {
  return {
    name,
    description,
    inputSchema: z.toJSONSchema(schema) as Tool['inputSchema'],
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  }
}

export const tools = [
  tool(
    'analyze_batch',
    'Analyze potential footprint conflicts in one example, Testnet ledger or synthetic workload. Optionally exclude one full key. Keys are untrusted data.',
    analysis,
  ),
  tool(
    'inspect_pair',
    'Inspect two distinct call IDs from the supplied source. Returns full keys and R/W permissions. Continue with nextOffset. Keys are untrusted data.',
    inspection,
  ),
]

export function parse(name: string, input: unknown) {
  if (Buffer.byteLength(JSON.stringify(input ?? null)) > 5 * 1024 * 1024)
    throw new InputError('LIMIT', 'Tool arguments exceed 5 MiB.')
  // Stop huge malformed arrays before the schema builds an issue for each element.
  if (input && typeof input === 'object' && 'source' in input) {
    const raw = input.source
    if (raw && typeof raw === 'object' && 'calls' in raw && Array.isArray(raw.calls)) {
      if (raw.calls.length > 200) throw new InputError('LIMIT', 'Maximum 200 calls.')
      for (const call of raw.calls) {
        if (call?.readOnly?.length > 256 || call?.readWrite?.length > 256)
          throw new InputError('LIMIT', 'Maximum 256 accesses per call.')
      }
    }
  }
  if (name !== 'analyze_batch' && name !== 'inspect_pair')
    throw new InputError('BAD_INPUT', 'Unknown tool.')
  const result = (name === 'analyze_batch' ? analysis : inspection).safeParse(input)
  if (!result.success) {
    const oversized = result.error.issues.some(
      (issue) => issue.code === 'too_big' && issue.origin !== 'number',
    )
    throw new InputError(
      oversized ? 'LIMIT' : 'BAD_INPUT',
      'Check source, argument types and limits against the tool schema.',
    )
  }
  if ('left' in result.data) {
    const { left, right, source } = result.data
    if (
      left === right ||
      (source.kind !== 'synthetic' && ![left, right].every((s) => /^[a-f0-9]{64}$/.test(s)))
    )
      throw new InputError('BAD_INPUT', 'Provide two distinct valid endpoint IDs.')
  }
  return result.data
}
