// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import * as THREE from 'three'
const mulberry32 = (a: number) => () => {
  let t = (a += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// Soft radial glow sprite for the stellar halo (canvas, runs in-browser).
let _glowTex: THREE.Texture | null = null
function glowTexture(): THREE.Texture | null {
  if (_glowTex) return _glowTex
  if (typeof document === 'undefined') return null
  const size = 256
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.7)')
  g.addColorStop(0.4, 'rgba(255,244,214,0.28)')
  g.addColorStop(0.75, 'rgba(255,238,200,0.06)')
  g.addColorStop(1, 'rgba(255,238,200,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  _glowTex = t
  return t
}
let _sunSurfaceTex: THREE.Texture | null = null
function sunSurfaceTexture(): THREE.Texture | null {
  if (_sunSurfaceTex) return _sunSurfaceTex
  if (typeof document === 'undefined') return null
  const w = 1024
  const h = 512
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const rng = mulberry32(20260624)

  // Bright near-white base so the multiply by per-domain colour stays luminous.
  ctx.fillStyle = 'rgb(214,214,214)'
  ctx.fillRect(0, 0, w, h)

  const blob = (x: number, y: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // Wrap blobs across the seam so granulation tiles around the sphere.
  const wrapBlob = (x: number, y: number, r: number, col: string) => {
    blob(x, y, r, col)
    if (x < 28) blob(x + w, y, r, col)
    else if (x > w - 28) blob(x - w, y, r, col)
  }

  // Hot granule centres (additive so cells glow brighter than the base).
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 2600; i++) {
    const a = (0.18 + rng() * 0.22).toFixed(3)
    wrapBlob(rng() * w, rng() * h, 4 + rng() * 11, `rgba(255,255,255,${a})`)
  }
  // Darker intergranular network between the cells.
  ctx.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 1500; i++) {
    const a = (0.1 + rng() * 0.16).toFixed(3)
    wrapBlob(rng() * w, rng() * h, 2 + rng() * 5, `rgba(0,0,0,${a})`)
  }
  // A handful of sunspots: dark umbra inside a softer penumbra.
  const spots = 4 + Math.floor(rng() * 4)
  for (let s = 0; s < spots; s++) {
    const sx = rng() * w
    const sy = h * (0.22 + rng() * 0.56)
    const r = 12 + rng() * 24
    wrapBlob(sx, sy, r * 1.9, 'rgba(0,0,0,0.45)')
    wrapBlob(sx, sy, r, 'rgba(0,0,0,0.82)')
  }

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 4
  _sunSurfaceTex = t
  return t
}
function gasGiantTexture(palette: string[], seed: number): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const w = 1024
  const h = 512
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const rng = mulberry32(seed)

  // Base vertical gradient through the palette.
  const g = ctx.createLinearGradient(0, 0, 0, h)
  palette.forEach((col, i) => g.addColorStop(i / (palette.length - 1), col))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Wavy latitudinal bands (alternating lighten/darken) for atmospheric flow.
  const nBands = 28
  for (let b = 0; b < nBands; b++) {
    const yc = (b / nBands) * h + (rng() - 0.5) * 6
    const bh = (h / nBands) * (0.55 + rng() * 1.0)
    const lighten = rng() > 0.5
    ctx.globalAlpha = 0.12 + rng() * 0.2
    ctx.fillStyle = lighten ? 'rgb(255,255,255)' : 'rgb(0,0,0)'
    const amp = 3 + rng() * 9
    const freq = 1 + rng() * 3
    const phase = rng() * Math.PI * 2
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const yy = yc + Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp
      if (x === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    for (let x = w; x >= 0; x -= 8) {
      const yy = yc + bh + Math.sin((x / w) * Math.PI * 2 * freq + phase + 1.3) * amp
      ctx.lineTo(x, yy)
    }
    ctx.closePath()
    ctx.fill()
  }

  // A few oval storms for life.
  const storms = 3 + Math.floor(rng() * 3)
  for (let s = 0; s < storms; s++) {
    const sx = rng() * w
    const sy = h * (0.28 + rng() * 0.44)
    const rx = 16 + rng() * 42
    const ry = 7 + rng() * 15
    ctx.globalAlpha = 0.2 + rng() * 0.22
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.5)'
    ctx.beginPath()
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

let planet: THREE.Texture | null = null
function planetTexture() {
  return (planet ??= gasGiantTexture(
    ['#7b8393', '#e4e6ef', '#9395a8', '#f7edd7', '#b2b7c8', '#868fa3'],
    306,
  ))
}

// Adapted from the donor's batched OrbitLines. Tracks are layout guides only.
function OrbitLines({ tracks }: { tracks: Projection['tracks'] }) {
  const positions = useMemo(() => {
    const segments = 192
    const data = new Float32Array(tracks.length * segments * 6)
    let ptr = 0
    for (const { center, radius } of tracks) {
      for (let i = 0; i < segments; i++) {
        for (const tick of [i, i + 1]) {
          data.set(orbit(center, (tick / segments) * 2 * Math.PI, radius), ptr)
          ptr += 3
        }
      }
    }
    return data
  }, [tracks])
  return (
    <lineSegments raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#9fcaff" transparent opacity={0.19} depthWrite={false} />
    </lineSegments>
  )
}

function Stardust({ compact }: { compact: boolean }) {
  const points = useMemo(() => {
    const random = mulberry32(158)
    const data = new Float32Array((compact ? 26000 : 42000) * 3)
    for (let i = 0; i < data.length; i += 3) {
      const x = (random() - 0.5) * 15000
      const width = 220 + random() ** 2 * 1900
      data[i] = x
      data[i + 1] = x * 0.36 + 400 * Math.sin(x / 1650) + (random() + random() + random() - 1.5) * width
      data[i + 2] = -4200 + random() * 1200
    }
    return data
  }, [compact])
  return (
    <points raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={1.15}
        sizeAttenuation={false}
        transparent
        opacity={compact ? 0.29 : 0.22}
        color="#b7cfff"
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function Sun({
  radius,
  color,
  onPick,
}: {
  radius: number
  color: string
  onPick: () => void
}) {
  return (
    <>
      <sprite scale={[radius * 8, radius * 8, 1]} raycast={() => {}}>
        <spriteMaterial
          map={glowTexture()}
          color={color}
          opacity={1}
          blending={THREE.AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </sprite>
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta < 6) onPick()
        }}
      >
        <sphereGeometry args={[radius, 32, 24]} />
        <meshStandardMaterial
          map={sunSurfaceTexture()}
          color={color}
          emissive={color}
          emissiveIntensity={0.62}
        />
      </mesh>
    </>
  )
}

import { useMemo, useRef, useLayoutEffect, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei/web/Html.js'
import type { Common } from '../model.js'
import { advance, writeSegments, orbit, type Projection } from './adapter.js'
import type { Edge } from '../../core/index.js'

type Links = Projection['links']

function Lines({
  links,
  select,
  highlight,
  bounds,
  fade = false,
}: {
  links: Links
  select: Common['select']
  highlight: (edge: Edge) => boolean
  bounds?: THREE.Sphere
  fade?: boolean
}) {
  const material = useRef<THREE.LineBasicMaterial>(null)
  const geometry = useRef<THREE.BufferGeometry>(null)
  const points = useMemo(() => {
    const data = new Float32Array(links.length * 6)
    writeSegments(links, data)
    return data
  }, [links])
  const colors = useMemo(() => new Float32Array(links.length * 8), [links])
  useLayoutEffect(() => {
    const color = new THREE.Color()
    // Keep all pair segments pickable. Attenuate the background independently of a focused subset.
    const matches = fade ? 0 : links.reduce((n, { edge }) => n + Number(highlight(edge)), 0)
    const strength = (count: number) => Math.min(1, Math.pow(16 / Math.max(1, count), 0.75))
    const active = strength(matches)
    const background = strength(links.length)
    links.forEach(({ edge }, i) => {
      const lit = !fade && highlight(edge)
      color.set(fade ? '#79869c' : lit ? '#ffb47e' : '#59465b')
      color.toArray(colors, i * 8)
      color.toArray(colors, i * 8 + 4)
      colors[i * 8 + 3] = colors[i * 8 + 7] = lit ? active : background
    })
    geometry.current!.getAttribute('color').needsUpdate = true
  }, [colors, links, fade, highlight])
  useFrame((_s, dt) => {
    if (!fade && geometry.current) {
      writeSegments(links, points)
      geometry.current.getAttribute('position').needsUpdate = true
    }
    if (fade && material.current)
      material.current.opacity = Math.max(0, material.current.opacity - dt * 1.8)
  })
  return (
    <lineSegments
      raycast={fade ? () => {} : THREE.LineSegments.prototype.raycast}
      onClick={(e) => {
        if (e.index === undefined || e.delta > 5 || fade) return
        e.stopPropagation()
        select({ edge: links[Math.floor(e.index / 2)]!.edge })
      }}
    >
      <bufferGeometry ref={geometry} boundingSphere={bounds ?? null}>
        <bufferAttribute attach="attributes-position" args={[points, 3]} usage={THREE.DynamicDrawUsage} />
        <bufferAttribute attach="attributes-color" args={[colors, 4]} />
      </bufferGeometry>
      <lineBasicMaterial
        ref={material}
        vertexColors
        transparent
        depthWrite={false}
        opacity={fade ? 0.65 : 1}
        toneMapped={false}
      />
    </lineSegments>
  )
}

function DenseAnchors({
  anchors,
  select,
  selected,
}: {
  anchors: Projection['anchors']
  select: Common['select']
  selected: string | null
}) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const instances = mesh.current!
    const matrix = new THREE.Matrix4()
    for (const [index, anchor] of anchors.entries()) {
      const r = anchor.radius
      instances.setMatrixAt(index, matrix.makeScale(r, r, r).setPosition(...anchor.position))
      instances.setColorAt(index, new THREE.Color(anchor.key === selected ? '#ffffff' : '#ffbe63'))
    }
    instances.instanceMatrix.needsUpdate = true
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true
    instances.computeBoundingSphere()
  }, [anchors, selected])
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, anchors.length]}
      onClick={(event) => {
        if (event.instanceId === undefined || event.delta > 5) return
        event.stopPropagation()
        select({ key: anchors[event.instanceId]!.key })
      }}
    >
      <sphereGeometry args={[1, 16, 12]} />
      <meshBasicMaterial map={sunSurfaceTexture()} />
    </instancedMesh>
  )
}

type Planet = Projection['bodies'][number] & {
  radius: number
  member: boolean
  picked: boolean
}

// One draw each for the textured worlds, camera-facing halos and selection rings.
// Instance order matches the projected bodies, so ray hits retain exact call IDs.
function Planets({ planets, bounds, select, compact }: {
  planets: Planet[]
  bounds: THREE.Sphere
  select: Common['select']
  compact: boolean
}) {
  const worlds = useRef<THREE.InstancedMesh>(null!)
  const halos = useRef<THREE.InstancedMesh>(null!)
  const rings = useRef<THREE.InstancedMesh>(null!)
  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const scaleVector = useMemo(() => new THREE.Vector3(), [])
  const count = planets.length
  useLayoutEffect(() => {
    const color = new THREE.Color()
    for (const mesh of [worlds.current, halos.current, rings.current]) {
      mesh.boundingSphere = bounds
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    }
    planets.forEach(({ picked, parent }, i) => {
      color.set(picked ? '#ffffff' : parent ? '#ff9360' : '#88c4ff')
      worlds.current.setColorAt(i, color)
      halos.current.setColorAt(i, color)
    })
    for (const mesh of [worlds.current, halos.current]) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }, [planets, bounds])
  useFrame(({ camera }) => {
    let marked = 0
    for (let i = 0; i < count; i++) {
      const { radius: r, position: p, member, picked } = planets[i]!
      worlds.current.setMatrixAt(i, matrix.makeScale(r, r, r).setPosition(...p))
      matrix.makeRotationFromQuaternion(camera.quaternion).scale(scaleVector.setScalar(r)).setPosition(...p)
      halos.current.setMatrixAt(i, matrix)
      if (picked || (member && count <= 55)) {
        const scale = r + 7
        rings.current.setMatrixAt(marked++, matrix.makeScale(scale, scale, 1).setPosition(...p))
      }
    }
    rings.current.count = marked
    worlds.current.instanceMatrix.needsUpdate = true
    halos.current.instanceMatrix.needsUpdate = true
    if (marked) rings.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={worlds} args={[undefined, undefined, count]} onClick={event => {
        if (event.instanceId === undefined || event.delta > 5) return
        event.stopPropagation()
        select({ id: planets[event.instanceId]!.id })
      }}>
        <sphereGeometry args={compact ? [1, 16, 12] : [1, 24, 16]} />
        <meshStandardMaterial map={planetTexture()} emissive="#171921" />
      </instancedMesh>
      <instancedMesh ref={halos} args={[undefined, undefined, count]} raycast={() => {}}>
        <planeGeometry args={[4, 4]} />
        <meshBasicMaterial map={glowTexture()} transparent opacity={0.3}
          depthWrite={false} blending={THREE.AdditiveBlending} />
      </instancedMesh>
      <instancedMesh ref={rings} args={[undefined, undefined, count]} raycast={() => {}}>
        <ringGeometry args={[0.96, 1.04, 48]} />
        <meshBasicMaterial color="#ffe7ca" side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  )
}

export default function GalaxySystem({
  portal,
  compact,
  narrow,
  model,
  scene,
  select,
  selection,
  reduced,
}: Common & { compact: boolean; narrow: boolean; portal: React.RefObject<HTMLElement>; scene: Projection; reduced: boolean }) {
  const { anchors, bodies, links } = scene
  const firstFrame = useRef(true)
  const elapsed = useRef(0)
  const callLabels = useRef(new Map<string, THREE.Group>())
  const badges = useRef(new Map<string, THREE.Group>())
  // Cosmograph's time-based planet positions, sampled before camera and HTML projection.
  useFrame((_, delta) => {
    if (firstFrame.current) {
      firstFrame.current = false
      requestAnimationFrame(() => document.dispatchEvent(new Event('galaxy-ready')))
    }
    if (!reduced) elapsed.current += Math.min(delta, 0.08)
    advance(scene, elapsed.current)
    for (const [id, group] of callLabels.current) {
      const position = scene.positions.get(id)
      if (position) group.position.fromArray(position)
    }
    if (links.length <= 12)
      for (const { uid, start, end } of links) {
        const badge = badges.current.get(uid)
        if (badge)
          badge.position.set(
            start[0] * 0.68 + end[0] * 0.32,
            start[1] * 0.68 + end[1] * 0.32,
            start[2] * 0.68 + end[2] * 0.32,
          )
      }
  }, -3)
  const previous = useRef(links)
  const [ghosts, setGhosts] = useState<Links>([])
  useLayoutEffect(() => {
    const active = new Set(links.map((l) => l.uid))
    const removed = previous.current.filter((l) => !active.has(l.uid))
    previous.current = links
    setGhosts(reduced ? [] : removed)
    if (!removed.length || reduced) return
    const timer = setTimeout(() => setGhosts([]), 500)
    return () => clearTimeout(timer)
  }, [links, reduced])
  const selectedKey =
    selection && 'key' in selection && scene.byKey.has(selection.key) ? selection.key : null
  function highlight(edge: Edge) {
    if (selectedKey) return edge.keys.includes(selectedKey)
    if (selection && 'id' in selection) return edge.pair.includes(selection.id)
    return !selection || !('edge' in selection) || selection.edge === edge
  }
  // Enclose every point on every track once, avoiding two full vertex scans per frame.
  // The sum of the orbit basis vector lengths is below 2, so 2r bounds its displacement.
  const bounds = useMemo(() => {
    const radius = scene.tracks.reduce((max, track) =>
      Math.max(max, Math.hypot(...track.center) + 2 * track.radius), 0)
    return new THREE.Sphere(new THREE.Vector3(), radius + 70)
  }, [scene])
  const labels = links.length <= 12
  const planets = useMemo(() => bodies.map(body => {
    const { id, parent } = body
    const call = model.calls.get(id)!
    const member = !!selectedKey &&
      (call.readOnly.includes(selectedKey) || call.readWrite.includes(selectedKey))
    const picked = !!selection && ('id' in selection ? selection.id === id :
      'edge' in selection && selection.edge.pair.includes(id))
    const radius = parent ? (labels ? 22 : Math.min(14, body.path.radius / 23)) : 10
    return { ...body, picked, member, radius }
  }), [bodies, model, selectedKey, selection, labels])
  return (
    <>
      <Stardust compact={compact} />
      <OrbitLines tracks={scene.tracks} />
      <sprite position={[-420, 90, -450]} scale={[1900, 1500, 1]} raycast={() => {}}>
        <spriteMaterial
          map={glowTexture()}
          color="#18366b"
          opacity={0.78}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite position={[400, -120, -380]} scale={[1540, 1240, 1]} raycast={() => {}}>
        <spriteMaterial
          map={glowTexture()}
          color="#692e43"
          opacity={0.54}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <Lines bounds={bounds} links={links} select={select} highlight={highlight} />
      {ghosts.length > 0 && <Lines links={ghosts} select={select} highlight={highlight} fade />}
      {anchors.length > 12 ? (
        <DenseAnchors anchors={anchors} selected={selectedKey} select={select} />
      ) : (
        anchors.map(({ key, uid, position, radius }) => (
          <group key={uid} position={position}>
            <Sun
              color={selectedKey === key ? '#fff19a' : '#ffad44'}
              radius={radius}
              onPick={() => select({ key })}
            />
            {anchors.length <= 6 && (
              <Html
                portal={portal}
                center
                position={[0, (radius + 24) * (position[0] > 0 ? 1 : -1), 0]}
                zIndexRange={[5, 1]}
              >
                <button
                  className="star-label"
                  title={model.tags.get(key)}
                  onClick={(e) => {
                    e.stopPropagation()
                    select({ key })
                  }}
                >
                  {model.label(key)}{' '}
                  <span>#{model.original.hotspots.findIndex((h) => h.key === key) + 1}</span>
                </button>
              </Html>
            )}
          </group>
        ))
      )}
      {planets.length > 0 && (
        <Planets planets={planets} bounds={bounds} select={select} compact={compact} />
      )}
      {planets.map(({ id, uid, position, parent, picked, member }) => {
        if (!picked && (!labels || !parent || narrow)) return null
        return (
          <group
            key={uid}
            ref={(node) => {
              if (node) callLabels.current.set(id, node)
              else callLabels.current.delete(id)
            }}
            position={position}
          >
              <Html portal={portal} center position={[0, 53, 0]} zIndexRange={[6, 2]}>
                <button
                  className="star-label"
                  onClick={(e) => {
                    e.stopPropagation()
                    select({ id })
                  }}
                >
                  {id.length <= 10 ? id : id.slice(0, 5)}
                  {member && selectedKey ? ' · ' + model.mode(id, selectedKey) : ''}
                </button>
              </Html>
          </group>
        )
      })}
      {labels &&
        links.map(({ uid, edge }) => {
          return (
            <group
              key={uid}
              ref={(node) => {
                if (node) badges.current.set(uid, node)
                else badges.current.delete(uid)
              }}
            >
              <Html portal={portal} center zIndexRange={[8, 4]}>
                <button
                  className="reason"
                  aria-label={'Inspect ' + edge.keys.length + ' causes for ' + edge.pair.join(' and ')}
                  onClick={(e) => {
                    e.stopPropagation()
                    select({ edge })
                  }}
                >
                  {edge.keys.length}
                </button>
              </Html>
            </group>
          )
        })}
    </>
  )
}
