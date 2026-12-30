import { it, expect } from 'vitest'
import voting from '../experiments/voting/examples/global.json' with { type: 'json' }
import recorded from '../fixtures/ledger.json' with { type: 'json' }
import second from '../fixtures/testnet-6481194.json' with { type: 'json' }
import { pack, unpack } from '../src/web/recorded.js'
import { load } from '../src/web/load.js'
import { advance, project, writeSegments } from '../src/web/galaxy/adapter.js'
import { excludeKey } from '../src/core/index.js'

for (const fixture of [recorded, second]) {
  it('round trips the recorded inputs for ' + fixture.ledger, () => {
    const { batch } = load(fixture)
    expect(unpack(JSON.parse(JSON.stringify(pack(batch))))).toEqual(batch)
  })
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

it('keeps moving line endpoints on their calls before and after exclusion', () => {
  const model = load(recorded)
  const key = model.original.hotspots.find((h) => model.label(h.key) === 'Balance')!.key
  for (const report of [model.original, excludeKey(model.batch.calls, key)]) {
    const scene = project(model, report)
    const buffer = new Float32Array(6 * scene.links.length)
    const start = structuredClone(scene.positions)
    for (const time of [1, 5, 25]) {
      advance(scene, time)
      writeSegments(scene.links, buffer)
      for (const body of scene.bodies) {
        expect(body.position).not.toEqual(start.get(body.id))
      }
      scene.links.forEach(({ edge }, i) => {
        expect(edge).toBe(report.edges[i])
        const expected = edge.pair.flatMap((id) => scene.positions.get(id)!)
        expect(buffer.slice(i * 6, i * 6 + 6)).toEqual(new Float32Array(expected))
      })
    }
    advance(scene, 0)
    expect(scene.positions).toEqual(start)
  }
})

it('keeps all 100 votes clear of the counter throughout their orbits', () => {
  const model = load(voting)
  const scene = project(model, model.original)
  expect(scene.links).toHaveLength(4950)
  expect(scene.bodies).toHaveLength(100)
  const star = scene.anchors[0]!
  // Project onto the overview camera plane. Even the far side must clear the star and its label.
  for (let time = 0; time < 60; time++) {
    advance(scene, time)
    const nearest = Math.min(...scene.bodies.map(({ position: [x, y, z] }) =>
      Math.hypot(x, y) * (940 - star.position[2]) / (940 - z)))
    expect(nearest).toBeGreaterThan(star.radius + 45)
  }
})
