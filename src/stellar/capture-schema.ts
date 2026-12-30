import { z } from 'zod'

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)
const encoded = z.string().min(1).max(174764)
const invocation = z.strictObject({
  id,
  contract: z.string().regex(/^C[A-Z2-7]{55}$/),
  source: z.string().regex(/^G[A-Z2-7]{55}$/),
  method: z.string().regex(/^[A-Za-z0-9_]{1,32}$/),
  argsXdr: z.array(encoded).max(32),
})

export const argument = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('u32'), value: z.uint32() }),
  z.strictObject({ type: z.literal('i32'), value: z.int32() }),
  z.strictObject({ type: z.literal('bool'), value: z.boolean() }),
  z.strictObject({ type: z.literal('string'), value: z.string().max(32000) }),
  z.strictObject({ type: z.literal('symbol'), value: z.string().regex(/^[A-Za-z0-9_]{1,32}$/) }),
  z.strictObject({ type: z.literal('address'), value: z.string().regex(/^[CG][A-Z2-7]{55}$/) }),
])
const typed = invocation.omit({ argsXdr: true }).extend({ args: z.array(argument).max(32) })

export const scenario = z.strictObject({
  network: z.literal('testnet'),
  calls: z.array(z.union([invocation, typed])).min(1).max(200),
})

export const capture = z.strictObject({
  kind: z.literal('capture'),
  network: z.literal('testnet'),
  origin: z.enum(['simulation', 'recorded']),
  calls: z.array(invocation.extend({
    ledger: z.int().positive().max(0xffffffff),
    transactionData: encoded,
  })).min(1).max(200),
})

export type Capture = z.infer<typeof capture>
