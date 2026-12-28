import { analyze, type Edge } from '../core/index.js'
import { decodeBatch } from '../stellar/decode.js'

// Compare the original keys once so exclusions cannot rename a surviving row.
function keyTags(keys: Iterable<string>, label: (key: string) => string) {
  const groups = new Map<string, string[]>()
  const tags = new Map<string, string>()
  for (const key of keys) {
    const suffix = key.slice(-12)
    const id = JSON.stringify([label(key), suffix])
    const group = groups.get(id) ?? []
    group.push(key)
    groups.set(id, group)
    tags.set(key, suffix)
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const first = group[0]!
    let start = 0
    while (start < first.length && group.every((key) => key[start] === first[start])) start++
    const snippets = group.map((key) => key.slice(start, start + 6))
    const distinct = new Set(snippets).size === group.length
    group.forEach((key, i) => {
      tags.set(key, distinct ? snippets[i] + '…' + key.slice(-12) : key)
    })
  }
  return tags
}

export function load(value: unknown) {
  const batch = decodeBatch(value)
  const original = analyze(batch.calls)
  const calls = new Map(batch.calls.map((call) => [call.id, call]))
  const mode = (id: string, key: string) => (calls.get(id)?.readWrite.includes(key) ? 'W' : 'R')
  const label = (key: string) => batch.keys.get(key)?.label.split(' (')[0] ?? key
  const short = (id: string) => (id.length > 14 ? id.slice(0, 6) + '…' + id.slice(-4) : id)
  const tags = keyTags(batch.keys.keys(), label)
  return { batch, original, calls, mode, label, short, tags }
}
export type Model = ReturnType<typeof load>
export type Selection = { key: string } | { edge: Edge } | { id: string } | null
export type Common = {
  model: Model
  selection: Selection
  select: (next: Selection) => void
}
