import { it, expect } from 'vitest'
import recorded from '../fixtures/ledger.json' with { type: 'json' }
import second from '../fixtures/testnet-6481194.json' with { type: 'json' }
import { load } from '../src/web/model.js'
import { project } from '../src/web/galaxy/adapter.js'
import { excludeKey } from '../src/core/index.js'

for (const fixture of [recorded, second]) {
  it('preserves exact report identities for ' + fixture.ledger, () => {
    const model = load(fixture)
    const report = model.original
    const scene = project(model, report)
    expect(scene.bodies.map((b) => b.uid)).toEqual(model.batch.calls.map((c) => 'call:' + c.id))
    expect(scene.bodies.filter((b) => b.parent === null)).toHaveLength(report.isolated)
    expect(scene.anchors.map((a) => a.uid)).toEqual(report.hotspots.map((h) => 'key:' + h.key))
    expect(scene.links.map((l) => l.edge)).toEqual(report.edges)
    expect(new Set(scene.links.map((l) => l.uid)).size).toBe(report.conflictingPairs)
  })
}
it('removes exactly three links and keeps both Reserve identities', () => {
  const model = load(recorded)
  const key = model.original.hotspots.find((h) => model.label(h.key) === 'Balance')!.key
  const before = project(model, model.original)
  const after = project(model, excludeKey(model.batch.calls, key))
  expect(before.links).toHaveLength(6)
  expect(after.links).toHaveLength(3)
  expect(after.bodies.filter((b) => !b.parent)).toHaveLength(31)
  for (const { edge, uid } of after.links) {
    expect(before.links.find((l) => l.uid === uid)!.edge.keys).toHaveLength(3)
    expect(edge.keys.map(model.label)).toEqual(['Reserve', 'Reserve'])
    expect(new Set(edge.keys).size).toBe(2)
  }
  expect(project(model, model.original)).toEqual(before)
})
it('handles empty, read-only and dense batches without sampling', () => {
  for (const n of [0, 1, 200]) {
    const calls = Array.from({ length: n }, (_, i) => ({
      id: String(i),
      readOnly: ['read'],
      readWrite: ['z', 'a'],
    }))
    const model = load({ kind: 'synthetic', calls })
    const scene = project(model, model.original)
    expect(scene.links).toHaveLength((n * (n - 1)) / 2 || 0)
    expect(scene.bodies).toHaveLength(n)
    if (n === 200) expect(scene.bodies.every((b) => b.parent === 'a')).toBe(true)
  }
})
