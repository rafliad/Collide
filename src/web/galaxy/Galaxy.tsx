import { Component, lazy, useEffect, useMemo, Suspense, useState, type ReactNode } from 'react'
import type { Panel } from '../main.js'
import { Database, ListTree, PanelRight, Scan, Pause, Play } from 'lucide-react'
import { project } from './adapter.js'
import type { Common } from '../model.js'
import type { Report } from '../../core/index.js'
const Scene = lazy(() => import('./Scene.js'))
const System = lazy(() => import('./GalaxySystem.js'))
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
      return { start: scene.positions.get(a)!, end: scene.positions.get(b)! }
    }
    const start =
      'id' in selection ? scene.positions.get(selection.id) : scene.byKey.get(selection.key)?.position
    return start ? { start } : null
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
          >
            <System
              model={model}
              selection={selection}
              select={props.select}
              scene={scene}
              reduced={reduced || paused}
            />
          </Scene>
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
