// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import GalaxySystem from './GalaxySystem.js'
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { Stars } from '@react-three/drei/core/Stars.js'
import * as THREE from 'three'
import { CameraController, type Focus } from './CameraControls.js'
// Ignore idle gaps. Require sustained headroom before restoring detail.
function FrameBudget({ change }: { change: (step: number) => void }) {
  const sample = useRef({ seconds: 0, frames: 0, fast: 0 })
  useFrame((_, delta) => {
    const s = sample.current
    if (delta > 0.5 || delta <= 0) return
    s.frames++
    s.seconds += delta
    if (s.seconds < 1.25) return
    const fps = s.frames / s.seconds
    s.fast = fps > 55 ? s.fast + 1 : 0
    if (fps < 40) change(-1)
    if (s.fast === 5) {
      change(1)
      s.fast = 0
    }
    s.seconds = s.frames = 0
  })
  return null
}

export default function Scene({
  system,
  inspecting,
  focus,
  paused,
  reset,
  clear,
  failed,
  reduced,
}: {
  system: Omit<ComponentProps<typeof GalaxySystem>, 'portal' | 'compact' | 'narrow'>
  inspecting: boolean
  focus: Focus | null
  paused: boolean
  reset: number
  clear: () => void
  failed: () => void
  reduced: boolean
}) {
  // Track where the pointer went down so a drag (orbit pan / fly mouse-look)
  // that ends over empty space doesn't count as a "missed click" and clear the
  // current selection/target lock.
  const host = useRef<HTMLDivElement>(null!)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => setVisible(!!entries[0]?.isIntersecting))
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  const downPos = useRef<{ x: number; y: number } | null>(null)

  const [size, setSize] = useState(() => ({ width: innerWidth, height: innerHeight }))
  const [level, setLevel] = useState(2)
  const narrow = size.width <= 650
  const compact = narrow || level === 0
  const active = !reduced && !paused && visible
  // Cap fragment work on high-DPI panels. Keep labels at native CSS resolution.
  const ceiling = Math.min(window.devicePixelRatio, 1.5,
    Math.sqrt(2_500_000 / (size.width * size.height)))
  const dpr = level === 2 ? ceiling : Math.min(level === 1 ? 1 : 0.85, ceiling * (level === 1 ? 0.9 : 0.8))
  useEffect(() => {
    const resize = () => setSize({ width: innerWidth, height: innerHeight })
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  return (
    <div
      className="cosmos"
      ref={host}
      onPointerDown={(e) => {
        downPos.current = { x: e.clientX, y: e.clientY }
      }}
    >
      <Canvas
        fallback={<p>WebGL unavailable. Use Table / 2D below.</p>}
        frameloop={active ? 'always' : 'demand'}
        camera={{
          position: [0, 0, 1100],
          fov: 55,
          near: 0.1,
          far: 60000,
        }}
        gl={{
          antialias: true,
          alpha: false,
          stencil: false,
        }}
        dpr={dpr}
        resize={{ debounce: 150 }}
        onCreated={({ gl, raycaster }) => {
          raycaster.params.Line.threshold = 5
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.08
          gl.domElement.addEventListener('webglcontextlost', failed, { once: true })
        }}
        onPointerMissed={(e) => {
          const d = downPos.current
          const moved = d ? Math.hypot(e.clientX - d.x, e.clientY - d.y) : 0
          if (moved <= 8) clear()
        }}
      >
        {active && <FrameBudget change={step => setLevel(n => Math.max(0, Math.min(2, n + step)))} />}
        <color attach="background" args={['#03030a']} />

        <ambientLight intensity={0.32} />
        <hemisphereLight args={['#2a3050', '#070710', 0.3]} />
        <directionalLight position={[-4, 6, 3]} intensity={4.1} />
        <Stars
          radius={6000}
          depth={1500}
          count={compact ? 12000 : 19800}
          factor={100}
          saturation={0}
          fade
          speed={reduced || paused ? 0 : 0.4}
        />
        <GalaxySystem {...system} portal={host} compact={compact} narrow={narrow} />
        <CameraController inspecting={inspecting} focus={focus} reset={reset} reduced={reduced} />
      </Canvas>
    </div>
  )
}
