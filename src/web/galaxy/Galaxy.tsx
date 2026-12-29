import { Component, lazy, useMemo, Suspense, useState, type ReactNode } from 'react'
import type { Panel } from '../main.js'
import { Database, ListTree, PanelRight, Scan } from 'lucide-react'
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
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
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
  const [focus, setFocus] = useState<import('./CameraControls.js').Point | null>(null)
  const select: Common['select'] = (next) => {
    if (next && 'edge' in next) {
      const [a, b] = next.edge.pair.map((id) => scene.positions.get(id)!)
      setFocus([(a![0] + b![0]) / 2, (a![1] + b![1]) / 2, (a![2] + b![2]) / 2])
    } else
      setFocus(
        next
          ? (('id' in next ? scene.positions.get(next.id) : scene.byKey.get(next.key)?.position) ??
              null)
          : null,
      )
    props.select(next)
  }
  if (failed) return <p className="pad">3D unavailable. Use the conflict map and table below.</p>
  return (
    <div className="observatory">
      <div className="viewbar">
        {tool('data', 'Data', <Database />)}
        {tool('map', 'Table / 2D', <ListTree />)}
        {tool('inspector', 'Inspector', <PanelRight />)}
        <button
          onClick={() => {
            show(null)
            setFocus(null)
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
            clear={() => select(null)}
          >
            <System
              model={model}
              selection={selection}
              select={select}
              scene={scene}
              reduced={reduced}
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
