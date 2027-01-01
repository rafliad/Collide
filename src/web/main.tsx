import { Galaxy } from './galaxy/Galaxy.js'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Database,
  Upload,
  RotateCcw,
  KeyRound,
  ArrowRight,
  X,
  Activity,
  Puzzle as PuzzleIcon,
} from 'lucide-react'
import { unpack, type pack } from './recorded.js'
import { excludeKey } from '../core/index.js'
import { Conflicts } from './Conflicts.js'
import { Inspector } from './Inspector.js'
import { useLedger } from './useLedger.js'
import { createModel, type Model, type Selection } from './model.js'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import './puzzle.css'
import './voting.css'

import './universe.css'
import './sky.css'
import { GetStarted } from './GetStarted.js'

declare const __RECORDED_BATCH__: ReturnType<typeof pack>
const example = createModel(unpack(__RECORDED_BATCH__))
const Puzzle = lazy(async () => ({ default: (await import('./Puzzle.js')).Puzzle }))
const Voting = lazy(async () => ({ default: (await import('./Voting.js')).Voting }))

function Importer({ apply }: { apply: (model: Model) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const version = useRef(0)
  async function parse(file?: File) {
    const token = ++version.current
    setBusy(true)
    setError('')
    try {
      if (file && file.size > 5 * 1024 * 1024) throw new Error('LIMIT · File exceeds 5 MiB')
      const value = file ? await file.text() : text
      const { load } = await import('./load.js')
      if (version.current !== token) return
      apply(load(value))
      dialog.current?.close()
      setText('')
    } catch (e) {
      if (version.current === token) setError(e instanceof Error ? e.message : 'Could not read JSON')
    } finally {
      if (version.current === token) setBusy(false)
    }
  }
  return (
    <>
      <button className="outline" onClick={() => dialog.current?.showModal()}>
        <Upload />
        Import JSON
      </button>
      <dialog
        ref={dialog}
        aria-label="Import JSON"
        onClose={() => {
          version.current++
          setError('')
          setBusy(false)
        }}
      >
        <div className="between">
          <h2>Import JSON</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <p>Import a Testnet batch, captured footprints or a synthetic workload. Up to 5 MiB, processed locally.</p>
        <input
          aria-label="Choose JSON file"
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void parse(file)
            e.target.value = ''
          }}
        />
        <textarea
          aria-label="Batch JSON"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='{"kind":"synthetic","calls":[{"id":"A","readOnly":[],"readWrite":["balance"]}]}'
        />
        {error && <p role="alert">{error}. Check the input and try again.</p>}
        <button className="primary" disabled={busy || !text.trim()} onClick={() => void parse()}>
          {busy ? 'Reading…' : 'Analyze JSON'}
        </button>
      </dialog>
    </>
  )
}

export type Panel = 'data' | 'map' | 'inspector' | null
function Workspace({ model, panel, show, analyze }: { analyze: boolean; model: Model; panel: Panel; show: (p: Panel) => void }) {
  // Keep the camera on return, but never initialize a hidden WebGL canvas on a deep link.
  const [visited, setVisited] = useState(analyze)
  useEffect(() => {
    if (analyze) setVisited(true)
  }, [analyze])
  const close = (name: string) => (
    <button className="fold" aria-label={'Close ' + name} onClick={() => show(null)}>
      <X />
    </button>
  )
  const { original, batch, label } = model
  const first = original.hotspots[0]?.key
  const [selection, setSelection] = useState<Selection>(first ? { key: first } : null)
  const [excluded, setExcluded] = useState<string>()
  const [report, setReport] = useState(original)
  function select(next: Selection) {
    setSelection(next)
    if (document.querySelector('.observatory') && !document.querySelector('.voting[open]')) {
      show(next ? 'inspector' : null)
      return
    }
    document.getElementById('inspector')?.focus({ preventScroll: true })
    if (window.innerWidth <= 850)
      document.getElementById('inspector')?.scrollIntoView({ block: 'start' })
  }
  function exclude(key?: string) {
    show(null)
    setExcluded(key)
    setReport(key ? excludeKey(batch.calls, key) : original)
    const current = key ?? excluded
    if (current) setSelection({ key: current })
    window.scrollTo(0, 0)
  }
  const common = { model, selection, select }
  const shared = report.hotspots.filter((h) => h.affectedPairs === report.conflictingPairs)
  function explanation() {
    if (!report.conflictingPairs) return 'No conflicting pairs remain.'
    if (!shared.length) return 'Select a surviving pair to see its remaining causes.'
    const names = shared.map((h) => label(h.key))
    if (names.length === 2 && names[0] === names[1])
      return 'Every remaining pair still shares both ' + names[0] + ' keys.'
    return 'Every remaining pair still shares ' + names[0] + '.'
  }
  return (
    <>
      {excluded && (
        <div className="notice exclusion" role="status">
          <span>
            Excluding <strong>{label(excluded)}</strong> {model.tags.get(excluded)} ·{' '}
            {original.conflictingPairs} → {report.conflictingPairs} pairs (
            {report.conflictingPairs - original.conflictingPairs})<br />
            {explanation()}
          </span>
          <button onClick={() => exclude()}>
            <RotateCcw />
            Reset
          </button>
        </div>
      )}
      <div className="metrics">
        {[
          ['Eligible calls', report.nodes, 'Calls included in analysis'],
          ['Conflicting pairs', report.conflictingPairs, 'Pairs sharing a key with a writer'],
          ['Isolated calls', report.isolated, 'Calls without conflicts'],
          [report.contestedKeys === 1 ? 'Contested key' : 'Contested keys', report.contestedKeys, 'Keys causing at least one conflict'],
        ].map(([name, value, definition]) => (
          <div key={name} className="metric">
            <span>{name}</span>
            <strong>{value}</strong>
            <small>{definition}</small>
          </div>
        ))}
      </div>

      <div className="workspace">
        <div>
          {(visited || analyze) && <Galaxy {...common} report={report} panel={panel} show={show} />}
          <div className="atlas">
            {close('map')}
            <div id="map">
              <Conflicts
                key={excluded ? 'excluded' + excluded : 'original'}
                {...common}
                report={report}
              />
            </div>
            <section className="rank">
              <div className="bar">
                <h2>
                  <KeyRound />
                  Contested keys
                </h2>
                <small>Ranked by affected pairs</small>
              </div>
              {!report.hotspots.length ? (
                <p className="pad">No contested keys in this model.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Readers</th>
                      <th>Writers</th>
                      <th>Pairs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.hotspots.map((h) => (
                      <tr
                        key={h.key}
                        className={
                          selection && 'key' in selection && selection.key === h.key ? 'chosen' : ''
                        }
                        onClick={() => select({ key: h.key })}
                      >
                        <td>
                          <button onClick={() => select({ key: h.key })}>
                            {label(h.key)}
                            {batch.kind !== 'synthetic' && <code>{model.tags.get(h.key)}</code>}
                          </button>
                        </td>
                        <td>{h.readers}</td>
                        <td>{h.writers}</td>
                        <td>
                          <span className="meter">
                            <i
                              style={{
                                width:
                                  (100 * h.affectedPairs) / report.hotspots[0]!.affectedPairs + '%',
                              }}
                            />
                          </span>
                          {h.affectedPairs}
                          <ArrowRight />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
        <div className="inspection">
          {close('inspector')}
          <Inspector {...common} exclude={exclude} excluded={excluded} />
        </div>
      </div>
    </>
  )
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const playing = route === '#puzzle'
  const voting = route === '#voting'
  useEffect(() => {
    function navigate() {
      setRoute(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const { model, revision, live, field, edit, busy, problem, request, apply } = useLedger(example)
  const [panel, setPanel] = useState<Panel>(null)
  function show(next: Panel) {
    if (!next && panel) document.getElementById('toggle-' + panel)?.focus({ preventScroll: true })
    setPanel(next)
    if (next)
      requestAnimationFrame(() => {
        const selector =
          next === 'data' ? '#sequence' : next === 'inspector' ? '#inspector' : '.atlas .fold'
        document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
      })
  }
  useEffect(() => setPanel(null), [revision, route])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) show(null)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [panel])
  const batch = model?.batch
  const synthetic = batch?.kind === 'synthetic'
  return (
    <>
      <header>
        <div className="wrap between">
          <div className="brand">
            <img src="/collide.svg" alt="" width="34" height="34" />
            COLLIDE
          </div>
          <nav className="actions">
            {!playing && (
              <>
                <a className="switch-view" href="#profiler">
                  Analyze
                </a>
                <a className="switch-view" href="#voting">
                  Voting
                </a>
              </>
            )}
            <a className="switch-view" href={playing ? '#profiler' : '#puzzle'}>
              {playing ? (
                <>
                  <Activity />
                  Profiler
                </>
              ) : (
                <>
                  <PuzzleIcon />
                  Puzzle
                </>
              )}
            </a>
            <GetStarted example={example} />
            <a className="switch-view docs-link" href="/docs">Docs</a>
            <a className="repo-link" href="https://github.com/rafliad/Collide"
              target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.49-2.7-.95-2.7-.95-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.81.06 1.24.83 1.24.83.72 1.23 1.88.88 2.34.67.07-.52.28-.88.51-1.08-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82a7.66 7.66 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.74-3.65 3.94.29.25.54.74.54 1.49v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/>
              </svg>
            </a>
          </nav>
        </div>
      </header>
      {playing && (
        <Suspense fallback={<p role="status" className="notice">Loading puzzle…</p>}>
          <Puzzle />
        </Suspense>
      )}
      <main className="wrap analysis" data-panel={panel ?? 'none'} hidden={playing}>
        <div className="controls">
          <button className="fold" aria-label="Close data" onClick={() => show(null)}>
            <X />
          </button>
          {batch && (
            <small className="data-count">
              {batch.received} received · {batch.failed} failed · {batch.other} non-invocations
            </small>
          )}
          <div className="between heading">
            <h1>See contention before you change your contract.</h1>
            <div className="actions">
              <button onClick={() => apply(example)}>
                <RotateCcw />
                Reset example
              </button>
              <Importer apply={apply} />
            </div>
          </div>
          <form
            className="ledger"
            onSubmit={(e) => {
              e.preventDefault()
              void request(field)
            }}
          >
            <label htmlFor="sequence">Recent Testnet ledger</label>
            <input
              id="sequence"
              inputMode="numeric"
              placeholder="Sequence"
              value={field}
              onChange={(e) => edit(e.target.value)}
            />
            <button type="button" onClick={() => request()}>
              Use latest
            </button>
            <button className="primary" disabled={!field}>
              Load ledger
            </button>
          </form>
        </div>
        {voting && (
          <details className="voting" open onToggle={e => {
            if (!e.currentTarget.open && location.hash === '#voting') location.hash = 'profiler'
          }}>
            <summary>Compare voting layouts <small>Local Soroban experiment</small></summary>
            <Suspense fallback={<p role="status" className="notice">Loading voting layouts…</p>}>
              <Voting apply={apply} active={model} />
            </Suspense>
          </details>
        )}
        {busy && (
          <p role="status" className="notice">
            {busy}
          </p>
        )}
        {problem && (
          <div role="alert" className="notice">
            {problem.message}
            {problem.retry && <button onClick={problem.retry}>Retry</button>}
          </div>
        )}
        {batch && model && (
          <>
            <div className="source">
              <Database />
              <strong>
                {live
                  ? 'Live Testnet'
                  : model === example
                    ? 'Recorded Testnet'
                    : synthetic
                      ? 'Synthetic import'
                      : batch.kind === 'capture'
                        ? 'Testnet capture · ' + batch.origin + ' · Unverified'
                        : 'Imported Testnet · Unverified'}
              </strong>
              {batch.kind === 'testnet' && (
                <details>
                  <summary>Ledger {batch.ledger}</summary>
                  <div>
                    {batch.closedAt} {batch.source || 'Source not supplied'}
                  </div>
                </details>
              )}
              <span>
                {batch.received} received · {batch.failed} failed · {batch.other} non-invocations
              </span>
            </div>
            {live && !batch.calls.length && batch.ledger && batch.ledger > 1 && (
              <button
                className="previous"
                onClick={() => {
                  const prev = String(batch.ledger! - 1)
                  edit(prev)
                  void request(prev)
                }}
              >
                Load previous ledger
              </button>
            )}
            <Workspace analyze={!playing && !voting} key={revision} model={model} panel={panel} show={show} />
          </>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
