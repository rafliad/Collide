// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import GalaxySystem from './GalaxySystem.js'
import { Canvas } from '@react-three/fiber'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { PerformanceMonitor } from '@react-three/drei/core/PerformanceMonitor.js'
import { Stars } from '@react-three/drei/core/Stars.js'
import * as THREE from 'three'
import { CameraController, type Focus } from './CameraControls.js'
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
  system: Omit<ComponentProps<typeof GalaxySystem>, 'portal'>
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

  // Adaptive resolution: start at up to 1.5x DPR, drop to 1x when the measured
  // frame rate declines (weaker GPUs, thermal throttling), climb back when it
  // recovers. PerformanceMonitor handles the sampling + hysteresis.
  const [dpr, setDpr] = useState(() =>
    typeof window === 'undefined' ? 1.5 : Math.min(1.5, window.devicePixelRatio),
  )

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
        frameloop={reduced || paused || !visible ? 'demand' : 'always'}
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
        {/* flipflops+onFallback: if the fps hovers around the threshold and the
            monitor keeps toggling, stop oscillating after 3 flips and settle at
            1x for the session (each dpr change resizes the render buffers). */}
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr(1)}
          onIncline={() => setDpr(Math.min(1.5, window.devicePixelRatio))}
          onFallback={() => setDpr(1)}
        />
        <color attach="background" args={['#03030a']} />

        <ambientLight intensity={0.32} />
        <hemisphereLight args={['#2a3050', '#070710', 0.3]} />
        <directionalLight position={[-4, 6, 3]} intensity={4.1} />
        <Stars
          radius={6000}
          depth={1500}
          count={19800}
          factor={100}
          saturation={0}
          fade
          speed={reduced || paused ? 0 : 0.4}
        />
        <GalaxySystem {...system} portal={host} />
        <CameraController inspecting={inspecting} focus={focus} reset={reset} reduced={reduced} />
      </Canvas>
    </div>
  )
}
