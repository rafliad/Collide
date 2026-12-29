import type { Report } from '../../core/index.js'
import type { Model } from '../model.js'
import type { Point } from './CameraControls.js'

function orbit(center: Point, angle: number, radius: number): Point {
  return [
    center[0] + radius * Math.cos(angle),
    center[1] + radius * 0.72 * Math.sin(angle),
    center[2] + radius * 0.17 * Math.sin(2 * angle),
  ]
}
export function project(model: Model, report: Report) {
  const count = report.hotspots.length
  const anchors = report.hotspots.map(({ key, affectedPairs }, i) => {
    const position: Point =
      count <= 3
        ? [i === 0 ? 0 : i === 1 ? -362 : 362, i === 0 ? 0 : i === 1 ? 72 : -72, -45]
        : orbit([0, 0, -50], i * 2.4, 410 * Math.sqrt((i + 0.5) / count))
    return {
      uid: 'key:' + key,
      key,
      position,
      radius: Math.min(17 + 7 * Math.sqrt(affectedPairs), 210 / Math.sqrt(count)),
    }
  })
  const byKey = new Map(anchors.map((a) => [a.key, a]))
  const weights = new Map(report.hotspots.map((h) => [h.key, h.affectedPairs]))
  const groups = new Map<string | null, string[]>()
  const parents = new Map<string, string | null>()
  for (const call of model.batch.calls) {
    const parent =
      [...call.readOnly, ...call.readWrite]
        .filter((k) => byKey.has(k))
        .sort((a, b) => weights.get(b)! - weights.get(a)! || (a < b ? -1 : a > b ? 1 : 0))[0] ?? null
    const group = groups.get(parent) ?? []
    group.push(call.id)
    groups.set(parent, group)
    parents.set(call.id, parent)
  }
  const positions = new Map<string, Point>()
  for (const [key, ids] of groups) {
    const center: Point = key === null ? [0, 0, 0] : byKey.get(key)!.position
    const radius = key === null ? 524 : count <= 3 ? 228 : Math.max(45, 265 / Math.sqrt(count))
    ids.sort().forEach((id, i) => {
      const angle = (2 * Math.PI * i) / ids.length + 0.61
      positions.set(id, orbit(center, angle, radius * (ids.length > 12 ? 1 - 0.18 * (i % 2) : 1)))
    })
  }
  const bodies = model.batch.calls.map(({ id }) => ({
    id,
    uid: 'call:' + id,
    parent: parents.get(id)!,
    position: positions.get(id)!,
  }))
  const links = report.edges.map((edge) => {
    const [a, b] = edge.pair
    return {
      uid: 'pair:' + JSON.stringify(edge.pair),
      edge,
      start: positions.get(a)!,
      end: positions.get(b)!,
    }
  })
  return { anchors, bodies, links, positions, byKey }
}
export type Projection = ReturnType<typeof project>
