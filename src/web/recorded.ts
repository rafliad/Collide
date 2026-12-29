import type { Batch } from '../stellar/decode.js'

// Keep each full XDR key once in the production bundle, even for heavily shared entries.
export function pack(batch: Batch) {
  const keys = [...batch.keys]
  const indices = new Map(keys.map(([key], i) => [key, i]))
  const index = (key: string) => {
    const i = indices.get(key)
    if (i === undefined) throw new Error('Missing recorded ledger key')
    return i
  }
  const calls = batch.calls.map(({ id, readOnly, readWrite }) => ({
    id, readOnly: readOnly.map(index), readWrite: readWrite.map(index),
  }))
  return { ...batch, keys, calls }
}

export function unpack(batch: ReturnType<typeof pack>): Batch {
  const key = (i: number) => batch.keys[i]![0]
  const calls = batch.calls.map(({ id, readOnly, readWrite }) => ({
    id, readOnly: readOnly.map(key), readWrite: readWrite.map(key),
  }))
  return { ...batch, keys: new Map(batch.keys), calls }
}
