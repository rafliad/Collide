import { Component, lazy, useEffect, useMemo, Suspense, useState, type ReactNode } from 'react'
import type { Panel } from '../main.js'
import { Database, ListTree, PanelRight, Scan, Pause, Play } from 'lucide-react'
import { project } from './adapter.js'
import type { Common } from '../model.js'
import type { Report } from '../../core/index.js'
const Scene = lazy(() => import('./Scene.js'))

class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <p>3D unavailable. Use the map and table below.</p> : this.props.children
  }
}
export function Galaxy(props: Common & { report: Report; panel: Panel; show: (p: Panel) => void }) {
  const [failed, fail] = useState(() => {
    const probe = document.createElement('canvas').getContext('webgl2')
    probe?.getExtension('WEBGL_lose_context')?.loseContext()
    return !probe
  })
  useEffect(() => {
    if (failed) document.dispatchEvent(new Event('galaxy-ready'))
  }, [failed])
  const [reset, setReset] = useState(0)
  const [motion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const [reduced, setReduced] = useState(motion.matches)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const update = () => setReduced(motion.matches)
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [motion])
  const { model, report, selection, panel, show } = props
  function tool(name: Exclude<Panel, null>, label: string, icon: ReactNode) {
    return (
      <button
        id={'toggle-' + name}
        aria-expanded={panel === name}
        onClick={() => show(panel === name ? null : name)}
      >
        {icon}
        {label}
      </button>
    )
  }
  const scene = useMemo(() => project(model, report), [model, report])
  const [overview, setOverview] = useState(selection)
  const focus = useMemo(() => {
    if (!selection || selection === overview) return null
    if ('edge' in selection) {
      const [a, b] = selection.edge.pair
      const start = scene.positions.get(a)!
      const end = scene.positions.get(b)!
      return { start, end, distance: Math.max(735, 1.15 * Math.hypot(
        start[0] - end[0], start[1] - end[1], start[2] - end[2])) }
    }
    const start =
      'id' in selection ? scene.positions.get(selection.id) : scene.byKey.get(selection.key)?.position
    if (!start) return null
    const distance = 'key' in selection && scene.anchors.length === 1 && scene.links.length > 12
      ? 940 : 515
    return { start, distance }
  }, [scene, selection, overview])
  if (failed) return <p className="pad">3D unavailable. Use the conflict map and table below.</p>
  return (
    <div className="observatory">
      <div className="viewbar">
        {tool('data', 'Data', <Database />)}
        {tool('map', 'Table / 2D', <ListTree />)}
        {tool('inspector', 'Inspector', <PanelRight />)}
        {!reduced && (
          <button
            aria-label={paused ? 'Resume orbits' : 'Pause orbits'}
            title={paused ? 'Resume orbits' : 'Pause orbits'}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play /> : <Pause />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
        )}
        <button
          onClick={() => {
            show(null)
            setOverview(selection)
            setReset(reset + 1)
          }}
        >
          <Scan />
          Reset view
        </button>
      </div>
      <Boundary>
        <Suspense fallback={<p>Loading galaxy…</p>}>
          <Scene
            inspecting={panel === 'inspector'}
            focus={focus}
            reduced={reduced}
            reset={reset}
            failed={() => fail(true)}
            paused={paused}
            clear={() => props.select(null)}
            system={{ model, selection, select: props.select, scene, reduced: reduced || paused }}
          />
        </Suspense>
      </Boundary>
      <div className="sky-key">
        <span>Contested key</span>
        <span>Conflicting call</span>
        <span>Isolated call</span>
        <span>Pair · cause count</span>
      </div>
      {!report.edges.length && (
        <p className="sky-empty">{report.nodes ? 'No overlapping writes' : 'No eligible calls'}</p>
      )}
    </div>
  )
}
