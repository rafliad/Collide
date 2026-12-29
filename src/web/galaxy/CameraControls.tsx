// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { useRef, useLayoutEffect } from 'react'
import * as THREE from 'three'
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export type Point = [number, number, number]
export function CameraController({
  focus,
  inspecting,
  reset,
  reduced,
}: {
  inspecting: boolean
  focus: Point | null
  reset: number
  reduced: boolean
}) {
  const orbitRef = useRef<OrbitControls>(null)
  const { camera, size, invalidate, gl } = useThree()
  const flight = useRef<null | {
    start: THREE.Vector3
    look: THREE.Vector3
    end: THREE.Vector3
    target: THREE.Vector3
    t: number
  }>(null)
  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement)
    orbitRef.current = orbit
    orbit.enableDamping = !reduced
    orbit.dampingFactor = 0.05
    orbit.minDistance = 12
    orbit.maxDistance = 9000
    orbit.maxPolarAngle = Math.PI / 1.4
    orbit.addEventListener('start', () => {
      flight.current = null
    })
    orbit.addEventListener('change', () => invalidate())
    return () => orbit.dispose()
  }, [camera, gl, invalidate, reduced])
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const { width: w, height: h } = size
    if (!inspecting) camera.clearViewOffset()
    else if (w <= 850) camera.setViewOffset(w, h, 0, Math.min(h * 0.19, 180), w, h)
    else camera.setViewOffset(w, h, 192, 0, w, h)
    invalidate()
  }, [camera, size, inspecting, invalidate])
  useLayoutEffect(() => {
    const orbit = orbitRef.current
    if (!orbit) return
    const target = new THREE.Vector3(...(focus ?? [0, 0, 0]))
    const end = target
      .clone()
      .add(
        new THREE.Vector3(0, 0, (focus ? 730 : 940) * Math.max(1, (1.21 * size.height) / size.width)),
      )
    flight.current = {
      start: camera.position.clone(),
      look: orbit.target.clone(),
      target,
      end,
      t: reduced ? 1 : 0,
    }
    invalidate()
  }, [camera, focus, reset, size.width, size.height, reduced, invalidate])
  useFrame((state, delta) => {
    const f = flight.current,
      orbit = orbitRef.current
    if (!orbit) return
    if (!f) {
      orbit.update()
      return
    }
    f.t = Math.min(1, f.t + delta * 1.45)
    const p = easeInOutCubic(f.t)
    state.camera.position.copy(f.start).lerp(f.end, p)
    orbit.target.copy(f.look).lerp(f.target, p)
    orbit.update()
    if (f.t === 1) flight.current = null
  })
  return null
}
