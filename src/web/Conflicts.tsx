import { useState } from 'react'
import { ChevronLeft, ChevronRight, Network, List, ChevronDown } from 'lucide-react'
import type { Edge, Report } from '../core/index.js'
import type { Common } from './model.js'

type Props = Common & { report: Report }

function Graph({ model, report, selection, select }: Props) {
  const ids = [...new Set(report.edges.flatMap((edge) => edge.pair))].sort()
  const originalIds = [...new Set(model.original.edges.flatMap((edge) => edge.pair))].sort()
  const compact = ids.length > 8
  const positions = new Map(
    ids.map((id, i) => {
      const angle = (2 * Math.PI * i) / ids.length - Math.PI / 2
      const x = ids.length === 4 ? [27, 73, 73, 27][i]! : 50 + 36 * Math.cos(angle)
      const y = ids.length === 4 ? [22, 22, 74, 74][i]! : 47 + 32 * Math.sin(angle)
      return [id, { x, y }]
    }),
  )
  const noHighlight =
    selection && 'key' in selection && !report.hotspots.some((h) => h.key === selection.key)
  const selected = (edge: Edge) =>
    noHighlight ||
    !selection ||
    ('key' in selection
      ? edge.keys.includes(selection.key)
      : 'edge' in selection
        ? edge === selection.edge
        : edge.pair.includes(selection.id))
  const active = new Set(report.edges.filter(selected).flatMap((edge) => edge.pair))
  return (
    <div className="canvas">
      <svg width="100%" height="100%" aria-hidden="true">
        {report.edges.map((edge) => {
          const [a, b] = edge.pair
          const p = positions.get(a)!
          const q = positions.get(b)!
          const coords = { x1: p.x + '%', y1: p.y + '%', x2: q.x + '%', y2: q.y + '%' }
          return (
            <g
              key={JSON.stringify(edge.pair)}
              className={selected(edge) ? 'active' : ''}
              onClick={() => select({ edge })}
            >
              <line {...coords} className="link" />
              <line {...coords} stroke="transparent" strokeWidth="14" />
            </g>
          )
        })}
      </svg>
      {!compact &&
        report.edges.map((edge) => {
          const [a, b] = edge.pair
          const p = positions.get(a)!
          const q = positions.get(b)!
          const ratio = Math.abs(p.y - q.y) > 45 && Math.abs(p.x - q.x) > 35 ? 0.34 : 0.5
          return (
            <button
              className={'cause ' + (selected(edge) ? 'active' : '')}
              key={JSON.stringify(edge.pair)}
              aria-label={'Inspect pair ' + a + ' and ' + b}
              onClick={() => select({ edge })}
              style={{ left: p.x + (q.x - p.x) * ratio + '%', top: p.y + (q.y - p.y) * ratio + '%' }}
            >
              {edge.keys.length}
            </button>
          )
        })}
      {ids.map((id) => {
        const p = positions.get(id)!
        const index = originalIds.indexOf(id)
        return (
          <button
            key={id}
            aria-label={'Inspect call ' + id}
            title={id}
            className={'node ' + (active.has(id) ? 'active ' : '') + (compact ? 'small' : '')}
            style={{ left: p.x + '%', top: p.y + '%' }}
            onClick={() => select({ id })}
          >
            {!compact && (
              <>
                <strong>{index < 26 ? String.fromCharCode(65 + index) : index + 1}</strong>
                <code>{model.short(id)}</code>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Pairs({ model, select, selection, report }: Props) {
  const [page, setPage] = useState(0)
  const [focus, setFocus] = useState('')
  const edges = focus ? report.edges.filter((e) => e.pair.includes(focus)) : report.edges
  const pages = Math.ceil(edges.length / 10)
  return (
    <div className="pairs">
      <label>
        Neighborhood{' '}
        <select
          value={focus}
          onChange={(e) => {
            setFocus(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All calls</option>
          {[...new Set(report.edges.flatMap((e) => e.pair))].sort().map((id) => (
            <option key={id} value={id}>
              {model.short(id)}
            </option>
          ))}
        </select>
      </label>
      <table>
        <thead>
          <tr>
            <th>First call</th>
            <th>Second call</th>
            <th>Keys</th>
          </tr>
        </thead>
        <tbody>
          {edges.slice(page * 10, page * 10 + 10).map((edge) => {
            const [a, b] = edge.pair
            return (
              <tr
                key={JSON.stringify(edge.pair)}
                onClick={() => select({ edge })}
                className={selection && 'edge' in selection && selection.edge === edge ? 'chosen' : ''}
              >
                <td>
                  <button
                    aria-label={'Inspect pair ' + a + ' and ' + b}
                    onClick={() => select({ edge })}
                  >
                    {model.short(a)}
                  </button>
                </td>
                <td>{model.short(b)}</td>
                <td>{edge.keys.length}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {pages > 1 && (
        <div className="pager">
          <button aria-label="Previous page" disabled={!page} onClick={() => setPage(page - 1)}>
            <ChevronLeft />
          </button>
          Page {page + 1} of {pages}
          <button aria-label="Next page" disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  )
}

export function Conflicts(props: Props) {
  const { model, report, select } = props
  const [table, setTable] = useState(false)
  const dense = report.conflictingPairs > 1000
  const connected = new Set(report.edges.flatMap((e) => e.pair))
  return (
    <section>
      <div className="bar">
        <h2>Conflict map</h2>
        {report.edges.length > 0 && !dense && (
          <div className="tabs">
            <button aria-pressed={!table} onClick={() => setTable(false)}>
              <Network />
              Graph
            </button>
            <button aria-pressed={table} onClick={() => setTable(true)}>
              <List />
              Table
            </button>
          </div>
        )}
      </div>
      {dense && <p className="pad">Dense graph · Filter by call to inspect its neighbors.</p>}
      {!report.edges.length ? (
        <p className="empty">{report.nodes ? 'No overlapping writes' : 'No eligible calls'}</p>
      ) : table || dense ? (
        <Pairs {...props} />
      ) : (
        <>
          <Graph {...props} />
          <div className="legend">
            <span>
              <i />
              Call
            </span>
            <span>
              <b />
              Conflicting pair
            </span>
            <span>
              <em>#</em>Shared causes
            </span>
          </div>
        </>
      )}
      {!!report.isolated && (
        <details className="isolates">
          <summary>
            <ChevronDown />
            {report.isolated} isolated {report.isolated === 1 ? 'call' : 'calls'}
          </summary>
          {[...model.calls.keys()]
            .filter((id) => !connected.has(id))
            .map((id) => (
              <button key={id} onClick={() => select({ id })}>
                {model.short(id)}
              </button>
            ))}
        </details>
      )}
    </section>
  )
}
