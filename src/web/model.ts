import { analyze, type Edge } from '../core/index.js'
import { decodeBatch } from '../stellar/decode.js'

export function load(value: unknown) {
  const batch = decodeBatch(value)
  const original = analyze(batch.calls)
  const calls = new Map(batch.calls.map((call) => [call.id, call]))
  const mode = (id: string, key: string) => (calls.get(id)?.readWrite.includes(key) ? 'W' : 'R')
  const label = (key: string) => batch.keys.get(key)?.label.split(' (')[0] ?? key
  const short = (id: string) => (id.length > 14 ? id.slice(0, 6) + '…' + id.slice(-4) : id)
  return { batch, original, calls, mode, label, short }
}
export type Model = ReturnType<typeof load>
export type Selection = { key: string } | { edge: Edge } | { id: string } | null
export type Common = {
  model: Model
  selection: Selection
  select: (next: Selection) => void
}
