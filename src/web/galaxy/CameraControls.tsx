// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { useRef, useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export type Point = [number, number, number]
export type Focus = { start: Point; end?: Point; distance?: number }
export function CameraController({
  focus,
  inspecting,
  reset,
  reduced,
}: {
  inspecting: boolean
  focus: Focus | null
  reset: number
  reduced: boolean
}) {
  const orbitRef = useRef<OrbitControls>(null)
  const { camera, size, invalidate, gl } = useThree()
  const flight = useRef<null | {
    start: THREE.Vector3
    look: THREE.Vector3
    distance: number
    t: number
  }>(null)
  const following = useRef(false)
  const offset = useRef(new THREE.Vector2())
  const [target, move] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3()] as const, [])
  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement)
    orbitRef.current = orbit
    orbit.enableDamping = !reduced
    orbit.dampingFactor = 0.05
    orbit.minDistance = 12
    orbit.maxDistance = 9000
    orbit.maxPolarAngle = Math.PI / 1.4
    orbit.addEventListener('start', () => {
      following.current = false
      flight.current = null
    })
    orbit.addEventListener('change', () => invalidate())
    return () => orbit.dispose()
  }, [camera, gl, invalidate, reduced])
  useLayoutEffect(() => {
    invalidate()
  }, [inspecting, invalidate])
  useLayoutEffect(() => {
    const orbit = orbitRef.current
    if (!orbit) return
    following.current = !!focus
    flight.current = {
      start: camera.position.clone(),
      look: orbit.target.clone(),
      distance:
        (focus ? (focus.distance ?? (focus.end ? 735 : 515)) : 940) * Math.max(1, (1.21 * size.height) / size.width),
      t: reduced ? 1 : 0,
    }
    invalidate()
  }, [camera, focus, reset, size.width, size.height, reduced, invalidate])
  useFrame((_, delta) => {
    const orbit = orbitRef.current
    if (!orbit) return
    const { width: w, height: h } = size
    if (camera instanceof THREE.PerspectiveCamera && w && h) {
      const x = inspecting && w > 850 ? 192 : 0,
        y = inspecting && w <= 850 ? Math.min(h * 0.19, 180) : 0
      const shift = offset.current
      if (
        shift.x !== x ||
        shift.y !== y ||
        camera.view?.fullWidth !== w ||
        camera.view.fullHeight !== h
      ) {
        const blend = reduced ? 1 : 1 - Math.exp(-delta * 8)
        shift.x += blend * (x - shift.x)
        shift.y += blend * (y - shift.y)
        if (Math.abs(x - shift.x) + Math.abs(y - shift.y) < 0.15) shift.set(x, y)
        else invalidate()
        camera.setViewOffset(w, h, shift.x, shift.y, w, h)
      }
    }
    const f = flight.current
    if (f || following.current) {
      if (focus) {
        target.fromArray(focus.start)
        if (focus.end) target.lerp(move.fromArray(focus.end), 0.5)
      } else target.set(0, 0, 0)
      if (f) {
        f.t = Math.min(1, f.t + Math.min(delta, 0.08) * 1.15)
        const p = easeInOutCubic(f.t)
        move.copy(target)
        move.z += f.distance
        camera.position.copy(f.start).lerp(move, p)
        orbit.target.copy(f.look).lerp(target, p)
        if (f.t === 1) flight.current = null
        else invalidate()
      } else {
        camera.position.add(move.subVectors(target, orbit.target))
        orbit.target.copy(target)
      }
    }
    orbit.update()
  }, -2)
  return null
}
