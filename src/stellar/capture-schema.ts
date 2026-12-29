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

export const scenario = z.strictObject({
  network: z.literal('testnet'),
  calls: z.array(invocation).min(1).max(200),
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
