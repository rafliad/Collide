import type { Report } from '../../core/index.js'
import type { Model } from '../model.js'
import type { Point } from './CameraControls.js'

export function orbit(center: Point, angle: number, radius: number, out: Point = [0, 0, 0]): Point {
  const x = radius * Math.cos(angle),
    y = radius * Math.sin(angle)
  out[0] = center[0] + x
  out[1] = center[1] + 0.63 * y + 0.16 * x
  out[2] = center[2] + 0.28 * y
  return out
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
      // Pair counts grow quadratically. Keep the star inside the projected inner orbit.
      radius: Math.min(
        17 + 7 * Math.sqrt(affectedPairs),
        30 + 3 * Math.log2(affectedPairs),
        68,
        76 / Math.sqrt(count),
      ),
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
  const tracks: { center: Point; radius: number }[] = []
  const paths = new Map<string, { center: Point; angle: number; radius: number; speed: number }>()
  const positions = new Map<string, Point>()
  for (const [key, ids] of groups) {
    const center: Point = key === null ? [0, 0, 0] : byKey.get(key)!.position
    const crowded = key !== null && ids.length > 12
    const solo = count === 1 && crowded
    const radius = key === null ? 524 : solo ? 450 : count <= 3 ? 228 : Math.max(45, 265 / Math.sqrt(count))
    const lanes = solo ? Math.min(6, Math.max(3, Math.ceil(ids.length / 26))) : ids.length > 12 ? 3 : 1
    const spacing = solo ? 224 / (lanes - 1) : radius * (crowded ? 0.14 : 0.085)
    for (let lane = 0; lane < lanes; lane++)
      tracks.push({ center, radius: radius - spacing * lane })
    ids.sort().forEach((id, i) => {
      const lane = i % lanes
      const population = Math.ceil((ids.length - lane) / lanes)
      const fraction = crowded
        ? (Math.floor(i / lanes) + lane / lanes) / population
        : i / ids.length
      const angle = 2 * Math.PI * fraction + 0.61
      const distance = radius - spacing * lane
      // Keep calls on one lane evenly spaced. The outer lanes drift more slowly.
      const speed = Math.min(0.21, 0.145 * Math.pow(228 / distance, 1.32))
      paths.set(id, { center, angle, radius: distance, speed })
      positions.set(id, orbit(center, angle, distance))
    })
  }
  const bodies = model.batch.calls.map(({ id }) => ({
    id,
    uid: 'call:' + id,
    parent: parents.get(id)!,
    path: paths.get(id)!,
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
  return { tracks, anchors, bodies, links, positions, byKey }
}
export type Projection = ReturnType<typeof project>

// Only presentation coordinates change. Every incident link references its body's tuple.
export function advance(scene: Projection, time: number) {
  for (const { path, position } of scene.bodies) {
    orbit(path.center, path.angle + time * path.speed, path.radius, position)
  }
}

export function writeSegments(links: Projection['links'], out: Float32Array) {
  let i = 0
  for (const { start, end } of links) {
    out[i++] = start[0]
    out[i++] = start[1]
    out[i++] = start[2]
    out[i++] = end[0]
    out[i++] = end[1]
    out[i++] = end[2]
  }
}
